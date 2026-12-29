<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Fakes;

use Kcms\Features\Access\Domain\Extensions\ParallelRequestLimit;

/**
 * A limit of parallel requests that does not depend on a host.
 */
final readonly class FixedParallelRequestLimit implements ParallelRequestLimit
{
    public function __construct(private int $limit = 2) {}

    public function parallelRequests(): int
    {
        return $this->limit;
    }
}
