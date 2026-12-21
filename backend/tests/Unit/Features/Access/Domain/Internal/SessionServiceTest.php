<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\ResolveSessionFailure;
use Kcms\Features\Access\Domain\Internal\SessionLifetime;
use Kcms\Features\Access\Domain\Internal\SessionService;
use Kcms\Features\Access\Domain\Internal\StartSessionFailure;
use Kcms\Features\Access\Domain\Model\Session;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Access\Fakes\InMemorySessions;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class SessionServiceTest extends TestCase
{
    private FrozenClock $clock;

    private InMemorySessions $repository;

    private SessionService $sessions;

    protected function setUp(): void
    {
        $this->clock = new FrozenClock();
        $this->repository = new InMemorySessions();
        $this->sessions = new SessionService($this->repository, new SessionLifetime(), $this->clock);
    }

    public function testATokenIsStoredOnlyAsItsHash(): void
    {
        $token = $this->start('u-1');

        self::assertMatchesRegularExpression('/^[A-Za-z0-9_-]{43}$/', $token);
        self::assertSame([hash('sha256', $token)], array_keys($this->repository->sessions));
        self::assertSame('u-1', $this->resolved($token)->userId);
    }

    public function testUnknownAndMalformedTokensResolveToNothing(): void
    {
        $this->start('u-1');

        self::assertSame(ResolveSessionFailure::NotFound, $this->sessions->resolve(str_repeat('A', 43)));
        self::assertSame(ResolveSessionFailure::NotFound, $this->sessions->resolve('not a token'));
    }

    public function testASessionEndsAfterOneDayWithoutActivity(): void
    {
        $token = $this->start('u-1');

        $this->clock->advance(86399);
        self::assertSame('u-1', $this->resolved($token)->userId);
        $this->clock->advance(86399);
        self::assertSame('u-1', $this->resolved($token)->userId);
        $this->clock->advance(86400);
        self::assertSame(ResolveSessionFailure::NotFound, $this->sessions->resolve($token));
    }

    public function testASessionEndsAfterThirtyDaysDespiteActivity(): void
    {
        $token = $this->start('u-1');

        for ($hour = 1; $hour < 30 * 24; ++$hour) {
            $this->clock->advance(3600);
            self::assertInstanceOf(Session::class, $this->sessions->resolve($token), "hour {$hour}");
        }
        $this->clock->advance(3600);
        self::assertSame(ResolveSessionFailure::NotFound, $this->sessions->resolve($token));
    }

    public function testTheLastActivityIsWrittenAtMostEveryFiveMinutes(): void
    {
        $token = $this->start('u-1');

        $this->clock->advance(299);
        $this->resolved($token);
        self::assertSame(0, $this->repository->touches);
        $this->clock->advance(1);
        $this->resolved($token);
        self::assertSame(1, $this->repository->touches);
        $this->resolved($token);
        self::assertSame(1, $this->repository->touches);
    }

    public function testAnEndedSessionResolvesToNothing(): void
    {
        $token = $this->start('u-1');

        self::assertNull($this->sessions->end($token));

        self::assertSame(ResolveSessionFailure::NotFound, $this->sessions->resolve($token));
    }

    public function testAnUnreachableDatabaseFailsTheSession(): void
    {
        $token = $this->start('u-1');
        $this->repository->unavailable = true;

        self::assertSame(StartSessionFailure::DatabaseFailed, $this->sessions->start('u-1'));
        self::assertSame(ResolveSessionFailure::DatabaseFailed, $this->sessions->resolve($token));
    }

    private function start(string $userId): string
    {
        $token = $this->sessions->start($userId);
        self::assertIsString($token);

        return $token;
    }

    private function resolved(string $token): Session
    {
        $session = $this->sessions->resolve($token);
        self::assertInstanceOf(Session::class, $session);

        return $session;
    }
}
