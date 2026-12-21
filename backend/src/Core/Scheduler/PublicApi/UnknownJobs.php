<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * A forced run named jobs that are not registered (ADR 033). Nothing ran.
 */
final class UnknownJobs extends \InvalidArgumentException
{
    /**
     * @param list<string> $jobIds the IDs that are not registered
     */
    public function __construct(public readonly array $jobIds)
    {
        parent::__construct(sprintf('Unknown jobs: %s.', implode(', ', $jobIds)));
    }
}
