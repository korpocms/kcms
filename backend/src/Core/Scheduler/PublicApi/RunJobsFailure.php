<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * A forced run named jobs that are not registered (ADR 033). Nothing ran.
 */
final readonly class RunJobsFailure implements Failure
{
    /**
     * @param list<string> $unknownJobIds the IDs that are not registered
     */
    public function __construct(public array $unknownJobIds) {}
}
