<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\FindLinkFailure;
use Kcms\Features\Access\Domain\Internal\FoundLink;
use Kcms\Features\Access\Domain\Internal\IssueLinkFailure;
use Kcms\Features\Access\Domain\Internal\LinkLifetime;
use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use Kcms\Features\Access\Domain\Internal\PasswordLinkService;
use Kcms\Features\Access\Domain\Internal\PasswordPolicy;
use Kcms\Features\Access\Domain\Internal\UseLinkFailure;
use Kcms\Features\Access\Domain\Model\IssuedLink;
use Kcms\Features\Access\Domain\Model\PasswordLinkKind;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\LinkAddress;
use Kcms\Features\Access\Domain\Ports\LinkUrlFailure;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryPasswordLinks;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemorySessions;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemoryUsers;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PasswordLinkServiceTest extends TestCase
{
    private const string PASSWORD = 'correct horse battery staple';

    private FrozenClock $clock;

    private InMemoryUsers $users;

    private InMemoryPasswordLinks $links;

    private InMemorySessions $sessions;

    private PasswordLinkService $service;

    protected function setUp(): void
    {
        $this->clock = new FrozenClock();
        $this->users = new InMemoryUsers();
        $this->links = new InMemoryPasswordLinks();
        $this->sessions = new InMemorySessions();
        $address = new class implements LinkAddress {
            public function url(string $token): string
            {
                return 'https://verein.example/app/password#'.$token;
            }
        };
        $this->service = $this->service($address);
        self::assertNull($this->users->add(new User('u-1', 'ben@verein.example', 'Ben', null, null, null, $this->clock->now())));
    }

    public function testATokenIsStoredOnlyAsItsHash(): void
    {
        $link = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');

        self::assertMatchesRegularExpression('/^[A-Za-z0-9_-]{43}$/', $link->token);
        self::assertSame('https://verein.example/app/password#'.$link->token, $link->url);
        self::assertSame(hash('sha256', $link->token), $this->links->links['u-1']->tokenHash);
        self::assertSame('u-9', $this->links->links['u-1']->issuedBy);
        self::assertEquals($this->clock->now()->modify('+7 days'), $link->expiresAt);
        $found = $this->found($link->token);
        self::assertSame(PasswordLinkKind::Activation, $found->link->kind);
        self::assertSame('ben@verein.example', $found->user->email);
    }

    public function testANewLinkReplacesTheOlderOne(): void
    {
        $older = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');
        $newer = $this->issue(PasswordLinkKind::Reset, LinkLifetime::SELF_SERVICE_RESET_SECONDS, null);

        self::assertCount(1, $this->links->links);
        self::assertSame(FindLinkFailure::Invalid, $this->service->find($older->token));
        self::assertSame(PasswordLinkKind::Reset, $this->found($newer->token)->link->kind);
    }

    public function testAnExpiredLinkIsInvalid(): void
    {
        $link = $this->issue(PasswordLinkKind::Reset, LinkLifetime::SELF_SERVICE_RESET_SECONDS, null);

        $this->clock->advance(3599);
        $this->found($link->token);
        $this->clock->advance(1);
        self::assertSame(FindLinkFailure::Invalid, $this->service->find($link->token));
    }

    public function testTheLinkOfABlockedAccountIsInvalid(): void
    {
        $link = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');

        self::assertNull($this->users->changeBlockedAt('u-1', $this->clock->now()));

        self::assertSame(FindLinkFailure::Invalid, $this->service->find($link->token));
    }

    public function testUnknownAndMalformedTokensAreInvalid(): void
    {
        $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');

        self::assertSame(FindLinkFailure::Invalid, $this->service->find(str_repeat('A', 43)));
        self::assertSame(FindLinkFailure::Invalid, $this->service->find('not a token'));
    }

    public function testUsingALinkSetsThePasswordEndsEverySessionAndUsesItUp(): void
    {
        $link = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');
        $now = $this->clock->now();
        self::assertNull($this->sessions->add(new Session(str_repeat('a', 64), 'u-1', $now, $now, $now->modify('+1 day'))));
        self::assertNull($this->sessions->add(new Session(str_repeat('b', 64), 'u-2', $now, $now, $now->modify('+1 day'))));

        $user = $this->service->use($link->token, self::PASSWORD);

        self::assertInstanceOf(User::class, $user);
        self::assertTrue(new PasswordHasher()->verify(self::PASSWORD, $this->ben()->passwordHash));
        self::assertSame($this->ben()->passwordHash, $user->passwordHash);
        self::assertSame([str_repeat('b', 64)], array_keys($this->sessions->sessions), 'Only the sessions of the account end.');
        self::assertSame([], $this->links->links);
        self::assertSame(FindLinkFailure::Invalid, $this->service->find($link->token));
    }

    public function testARejectedPasswordKeepsTheLink(): void
    {
        $link = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');

        self::assertSame(UseLinkFailure::PasswordTooShort, $this->service->use($link->token, 'too short'));
        self::assertSame(UseLinkFailure::PasswordTooLong, $this->service->use($link->token, str_repeat('x', 129)));

        self::assertNull($this->ben()->passwordHash);
        $this->found($link->token);
    }

    public function testAnUnreadableMainAddressIssuesNoLink(): void
    {
        $service = $this->service(new class implements LinkAddress {
            public function url(string $token): LinkUrlFailure
            {
                return LinkUrlFailure::ConfigurationFailed;
            }
        });

        self::assertSame(IssueLinkFailure::ConfigurationFailed, $service->issue($this->ben(), PasswordLinkKind::Reset, LinkLifetime::ISSUED_SECONDS, null));
        self::assertSame([], $this->links->links);
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $link = $this->issue(PasswordLinkKind::Activation, LinkLifetime::ISSUED_SECONDS, 'u-9');
        $this->links->unavailable = true;

        self::assertSame(IssueLinkFailure::DatabaseFailed, $this->service->issue($this->ben(), PasswordLinkKind::Reset, LinkLifetime::ISSUED_SECONDS, null));
        self::assertSame(FindLinkFailure::DatabaseFailed, $this->service->find($link->token));
        self::assertSame(UseLinkFailure::DatabaseFailed, $this->service->use($link->token, self::PASSWORD));
    }

    private function service(LinkAddress $address): PasswordLinkService
    {
        return new PasswordLinkService($this->links, $this->users, $this->sessions, new PasswordPolicy(), new PasswordHasher(), $address, $this->clock);
    }

    private function issue(PasswordLinkKind $kind, int $lifetimeSeconds, ?string $issuedBy): IssuedLink
    {
        $link = $this->service->issue($this->ben(), $kind, $lifetimeSeconds, $issuedBy);
        self::assertInstanceOf(IssuedLink::class, $link);

        return $link;
    }

    private function found(string $token): FoundLink
    {
        $found = $this->service->find($token);
        self::assertInstanceOf(FoundLink::class, $found);

        return $found;
    }

    private function ben(): User
    {
        return $this->users->users['u-1'];
    }
}
