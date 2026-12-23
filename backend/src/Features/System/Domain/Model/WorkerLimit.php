<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The number of PHP workers of the host (ADR 045), which the peak of
 * parallel requests is compared with. An administrator sets it; without
 * it, the check is not made.
 */
final readonly class WorkerLimit
{
    public const int MIN = 1;

    public const int MAX = 64;

    public static function isValid(int $workers): bool
    {
        return $workers >= self::MIN && $workers <= self::MAX;
    }
}
