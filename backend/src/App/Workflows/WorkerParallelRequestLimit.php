<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Access\Domain\Extensions\ParallelRequestLimit;
use Kcms\Features\System\Domain\PublicApi\SystemFacade;

/**
 * The limit that the System feature derives from the worker limit, for
 * the sessions of the Access feature (ADR 051).
 */
final readonly class WorkerParallelRequestLimit implements ParallelRequestLimit
{
    public function __construct(private SystemFacade $system) {}

    public function parallelRequests(): int
    {
        return $this->system->parallelRequests();
    }
}
