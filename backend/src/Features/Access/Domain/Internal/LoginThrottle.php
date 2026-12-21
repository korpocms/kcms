<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Model\FailedLogins;

/**
 * The brute-force delay of ADR 030. Each account and each client address
 * may fail five times; after the n-th failure beyond that, the next
 * attempt is accepted only 2^(n-5) seconds after the last failure, at
 * most 15 minutes. Failures are forgotten after 24 hours.
 */
final readonly class LoginThrottle
{
    public const int FREE_FAILURES = 5;

    public const int MAX_DELAY_SECONDS = 900;

    public const int MEMORY_SECONDS = 86400;

    /**
     * The delay after the given number of failures.
     */
    public function delayAfter(int $failures): int
    {
        $excess = $failures - self::FREE_FAILURES;
        if ($excess <= 0) {
            return 0;
        }

        // 2^10 already exceeds the cap; this also keeps the shift in range.
        return $excess >= 10 ? self::MAX_DELAY_SECONDS : min(self::MAX_DELAY_SECONDS, 1 << $excess);
    }

    /**
     * The seconds until the next attempt is accepted; 0 if it is now.
     */
    public function retryAfter(FailedLogins $failures, \DateTimeImmutable $now): int
    {
        if (null === $failures->lastFailedAt) {
            return 0;
        }
        $acceptedAt = $failures->lastFailedAt->getTimestamp() + $this->delayAfter($failures->count);

        return max(0, $acceptedAt - $now->getTimestamp());
    }

    /**
     * When a failure recorded now is forgotten.
     */
    public function expiresAt(\DateTimeImmutable $now): \DateTimeImmutable
    {
        return $now->modify(sprintf('+%d seconds', self::MEMORY_SECONDS));
    }
}
