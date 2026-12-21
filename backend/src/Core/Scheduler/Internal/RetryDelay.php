<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

/**
 * The delay before a failed job is retried (ADR 033): one minute after
 * the first failure, doubling with every further failure, at most a day.
 */
final class RetryDelay
{
    public const int FIRST_SECONDS = 60;

    public const int MAX_SECONDS = 86_400;

    private function __construct() {}

    /**
     * @param int $failures the failures in a row, at least 1
     */
    public static function afterFailures(int $failures): int
    {
        $exponent = max(0, $failures - 1);
        // 2^11 minutes already exceed a day; a larger exponent could overflow.
        if ($exponent > 11) {
            return self::MAX_SECONDS;
        }

        return min(self::MAX_SECONDS, self::FIRST_SECONDS * 2 ** $exponent);
    }
}
