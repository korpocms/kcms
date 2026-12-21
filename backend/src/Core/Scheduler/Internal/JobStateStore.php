<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Psr\Log\LoggerInterface;

/**
 * The job states in the table core_scheduler_job.
 */
final readonly class JobStateStore
{
    public const string TABLE = 'core_scheduler_job';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * @return array<string, JobState>|ReadJobStatesFailure by job ID
     */
    #[\NoDiscard]
    public function all(): array|ReadJobStatesFailure
    {
        $rows = $this->persistence->fetchAll('SELECT job_id, next_run_at, failures FROM '.self::TABLE);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Job states not read', ['failure' => $rows]);

            return ReadJobStatesFailure::DatabaseFailed;
        }
        $states = [];
        foreach ($rows as $row) {
            $jobId = $row['job_id'];
            if (!is_string($jobId)) {
                continue;
            }
            $nextRunAt = StoredTime::fromStored($row['next_run_at']);
            if ($nextRunAt instanceof ParseStoredTimeFailure) {
                $this->logger->error('Job state is corrupt', ['job' => $jobId, 'failure' => $nextRunAt]);

                return ReadJobStatesFailure::CorruptState;
            }
            $states[$jobId] = new JobState($jobId, $nextRunAt, is_numeric($row['failures']) ? (int) $row['failures'] : 0);
        }

        return $states;
    }

    #[\NoDiscard]
    public function save(JobState $state, int $ranAt): ?SaveJobStateFailure
    {
        $affected = $this->persistence->executeStatement(
            'REPLACE INTO '.self::TABLE.' (job_id, next_run_at, last_run_at, failures) VALUES (?, ?, ?, ?)',
            [$state->jobId, StoredTime::toStored($state->nextRunAt), StoredTime::toStored($ranAt), $state->failures],
        );
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Job state not saved', ['job' => $state->jobId, 'failure' => $affected]);

            return SaveJobStateFailure::DatabaseFailed;
        }

        return null;
    }
}
