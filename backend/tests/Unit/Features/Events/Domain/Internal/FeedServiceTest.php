<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Internal\FeedAccountFailure;
use Kcms\Features\Events\Domain\Internal\FeedService;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedAccess;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\EventFixtures;
use Kcms\Tests\Unit\Features\Events\Fakes\InMemoryEventStore;
use PHPUnit\Framework\TestCase;

/**
 * The feeds and their tokens (ADR 038).
 *
 * @internal
 *
 * @coversNothing
 */
final class FeedServiceTest extends TestCase
{
    private InMemoryEventStore $store;

    private FeedService $feeds;

    protected function setUp(): void
    {
        $this->store = new InMemoryEventStore();
        $this->feeds = new FeedService($this->store, new FrozenClock());
    }

    public function testTheFeedHasOnlyTheEventsTheCallerSees(): void
    {
        $this->store->events = [
            'e-public' => EventFixtures::event(id: 'e-public'),
            'e-internal' => EventFixtures::event(isPublic: false, id: 'e-internal'),
        ];

        $public = $this->feeds->feed(static fn (Event $event): bool => $event->isPublic);
        $personal = $this->feeds->feed(static fn (Event $event): bool => true);

        self::assertIsString($public);
        self::assertIsString($personal);
        self::assertStringContainsString("UID:e-public\r\n", $public);
        self::assertStringNotContainsString('e-internal', $public);
        self::assertStringContainsString("UID:e-internal\r\n", $personal);
    }

    public function testATokenIsShownOnceStoredAsItsHashAndReplacedOnRenewal(): void
    {
        $opened = $this->feeds->openFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $opened);
        $token = $opened->token;
        self::assertIsString($token);
        self::assertMatchesRegularExpression('/^[A-Za-z0-9_-]{43}$/', $token);
        self::assertSame(hash('sha256', $token), $this->store->feedTokens['u-1'][1]);
        self::assertSame('u-1', $this->feeds->feedAccount($token));

        $again = $this->feeds->openFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $again);
        self::assertNull($again->token, 'Only the hash is stored, so the token cannot be shown again.');

        $renewed = $this->feeds->renewFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $renewed);
        self::assertSame(FeedAccountFailure::UnknownToken, $this->feeds->feedAccount($token));
        self::assertSame('u-1', $this->feeds->feedAccount((string) $renewed->token));
        self::assertSame(FeedAccountFailure::UnknownToken, $this->feeds->feedAccount('events'));
    }
}
