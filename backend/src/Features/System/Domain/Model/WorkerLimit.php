<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The number of PHP workers of the host (ADR 045), which the peak of
 * parallel requests is compared with. An administrator sets it; without
 * it, the check is not made. The app derives from it how many requests a
 * browser tab may run at once (ADR 051).
 */
final readonly class WorkerLimit
{
    public const int MIN = 1;

    public const int MAX = 64;

    private const int PARALLEL_REQUESTS_WITHOUT_LIMIT = 2;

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
}
