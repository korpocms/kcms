<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Features\Installation\Domain\Model\SetupRecord;

/**
 * The delay after wrong setup codes, counted for all callers together
 * because the setup has one code: five wrong codes are free, after the
 * n-th wrong code beyond that the next attempt is accepted only
 * 2^(n-5) seconds later, at most 15 minutes. Wrong codes are forgotten
 * 24 hours after the last one, after a correct code, and when a new code
 * is generated.
 */
final readonly class SetupCodeThrottle
{
    public const int FREE_FAILURES = 5;

    public const int MAX_DELAY_SECONDS = 900;

    public const int MEMORY_SECONDS = 86400;

    /**
     * The seconds until the next attempt is accepted; 0 if it is now.
     */
    public function retryAfter(SetupRecord $record, \DateTimeImmutable $now): int
    {
        $failures = $this->failures($record, $now);
        if (null === $record->lastFailedCodeAt || $failures <= self::FREE_FAILURES) {
            return 0;
        }
        $excess = $failures - self::FREE_FAILURES;
        // 2^10 already exceeds the cap; this also keeps the shift in range.
        $delay = $excess >= 10 ? self::MAX_DELAY_SECONDS : min(self::MAX_DELAY_SECONDS, 1 << $excess);

        return max(0, $record->lastFailedCodeAt->getTimestamp() + $delay - $now->getTimestamp());
    }

    /**
     * The record with one more wrong code.
     */
    public function recordFailure(SetupRecord $record, \DateTimeImmutable $now): SetupRecord
    {
        return $record->withFailedCode($this->failures($record, $now) + 1, $now);
    }

    private function failures(SetupRecord $record, \DateTimeImmutable $now): int
    {
        $last = $record->lastFailedCodeAt;

        return null === $last || $now->getTimestamp() - $last->getTimestamp() >= self::MEMORY_SECONDS ? 0 : $record->failedCodes;
    }
}
