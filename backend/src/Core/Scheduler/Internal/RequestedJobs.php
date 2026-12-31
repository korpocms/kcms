<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Psr\Log\LoggerInterface;

/**
 * The jobs that the next runs start, due or not (ADR 033). Each has its
 * own file in the tmp directory of the data directory, so requests of
 * other jobs, made at the same time, never overwrite each other, and
 * taking one is a single deletion.
 *
 * A file that cannot be written or deleted is logged here: the job then
 * runs at its due time, or once more than needed.
 */
final readonly class RequestedJobs
{
    public function __construct(
        private ConfigurationStore $store,
        private LoggerInterface $logger,
    ) {}

    public function add(string $jobId): void
    {
        $failure = $this->store->write(self::file($jobId), ['job' => $jobId]);
        if (null !== $failure) {
            $this->logger->error('Requested job not stored', ['job' => $jobId, 'failure' => $failure]);
        }
    }

    public function has(string $jobId): bool
    {
        return $this->store->exists(self::file($jobId));
    }

    /**
     * Forgets the request of a job. Call it right before the job starts:
     * a job that the run does not reach stays requested, and one requested
     * while it runs is run again.
     */
    public function take(string $jobId): void
    {
        $failure = $this->store->delete(self::file($jobId));
        if (null !== $failure) {
            $this->logger->error('Requested job not deleted', ['job' => $jobId, 'failure' => $failure]);
        }
    }

    /**
     * Job IDs have characters and a length that file names must not have.
     */
    private static function file(string $jobId): string
    {
        return 'scheduler-requested-'.hash('sha256', $jobId);
    }
}
