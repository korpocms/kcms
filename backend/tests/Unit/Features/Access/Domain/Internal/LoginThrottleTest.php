<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\LoginThrottle;
use Kcms\Features\Access\Domain\Model\FailedLogins;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LoginThrottleTest extends TestCase
{
    public function testTheDelayDoublesAfterFiveFreeFailuresUpToFifteenMinutes(): void
    {
        $throttle = new LoginThrottle();

        self::assertSame(
            [0, 0, 0, 2, 4, 8, 512, 900, 900, 900],
            array_map($throttle->delayAfter(...), [0, 1, 5, 6, 7, 8, 14, 15, 16, 10000]),
        );
    }

    public function testTheNextAttemptWaitsForTheDelayAfterTheLastFailure(): void
    {
        $throttle = new LoginThrottle();
        $lastFailure = new \DateTimeImmutable('2026-12-21 12:00:00');
        $failures = new FailedLogins(7, $lastFailure);

        self::assertSame(4, $throttle->retryAfter($failures, $lastFailure));
        self::assertSame(1, $throttle->retryAfter($failures, $lastFailure->modify('+3 seconds')));
        self::assertSame(0, $throttle->retryAfter($failures, $lastFailure->modify('+4 seconds')));
        self::assertSame(0, $throttle->retryAfter(new FailedLogins(0, null), $lastFailure));
        self::assertSame(0, $throttle->retryAfter(new FailedLogins(5, $lastFailure), $lastFailure));
    }

    public function testFailuresAreForgottenAfterOneDay(): void
    {
        $now = new \DateTimeImmutable('2026-12-21 12:00:00');

        self::assertEquals($now->modify('+1 day'), new LoginThrottle()->expiresAt($now));
    }
}
