<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Model;

/**
 * The stored worker limit, or none while no limit is set.
 */
final readonly class WorkerLimitLookup
{
    public function __construct(public ?int $workers) {}
}
