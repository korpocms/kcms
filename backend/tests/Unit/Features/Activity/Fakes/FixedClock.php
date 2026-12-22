<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Activity\Fakes;

use Kcms\Core\Clock\PublicApi\Clock;

/**
 * A clock that always shows the same time: 22 December 2026, 12:00 UTC
 * by default.
 */
final readonly class FixedClock implements Clock
{
    public function __construct(private \DateTimeImmutable $now = new \DateTimeImmutable('2026-12-22T12:00:00+00:00')) {}

    public function now(): \DateTimeImmutable
    {
        return $this->now;
    }
}
