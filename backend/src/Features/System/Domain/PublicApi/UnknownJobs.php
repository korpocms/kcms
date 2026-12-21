<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * Listed jobs are not registered (ADR 033). Nothing ran.
 */
final readonly class UnknownJobs implements RunJobsFailure
{
    /**
     * @param list<string> $jobIds the listed IDs that are not registered, in their listed order
     */
    public function __construct(public array $jobIds) {}
}
