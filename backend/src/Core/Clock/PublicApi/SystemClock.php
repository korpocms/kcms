<?php

declare(strict_types=1);

namespace Kcms\Core\Clock\PublicApi;

/**
 * The real time in UTC.
 */
final readonly class SystemClock implements Clock
{
    public function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }
}
