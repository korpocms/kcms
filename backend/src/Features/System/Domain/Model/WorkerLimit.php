<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The number of PHP workers of the host (ADR 045), which the peak of
 * parallel requests is compared with. An administrator sets it; without
 * it, the check is not made. The app derives from it how many requests a
 * browser tab may run at once (ADR 051) and how many large files are
 * sent at once (ADR 041).
 */
final readonly class WorkerLimit
{
    public const int MIN = 1;

    public const int MAX = 64;

    private const int PARALLEL_REQUESTS_WITHOUT_LIMIT = 2;

    private const int FILE_TRANSFERS_WITHOUT_LIMIT = 2;

    private const int MAX_FILE_TRANSFERS = 8;

    public static function isValid(int $workers): bool
    {
        return $workers >= self::MIN && $workers <= self::MAX;
    }

    /**
     * How many requests one browser tab may run at once: the logarithm
     * leaves workers for several users on a small host and still grows
     * on a larger one.
     *
     * @param null|int $workers a valid worker limit, or null while none is set
     */
    public static function parallelRequests(?int $workers): int
    {
        if (null === $workers) {
            return self::PARALLEL_REQUESTS_WITHOUT_LIMIT;
        }
        // The binary digits give the exact floor(log2()); log() rounds.
        $log2 = strlen(decbin($workers)) - 1;

        return max(1, min($workers, $log2));
    }

    /**
     * How many large files the installation sends at once: half the
     * workers, so that slow downloads leave the other half to everyone
     * else.
     *
     * @param null|int $workers a valid worker limit, or null while none is set
     */
    public static function fileTransfers(?int $workers): int
    {
        if (null === $workers) {
            return self::FILE_TRANSFERS_WITHOUT_LIMIT;
        }

        return max(1, min(self::MAX_FILE_TRANSFERS, intdiv($workers, 2)));
    }
}
