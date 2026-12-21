<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

use Kcms\Core\Database\PublicApi\Persistence;

/**
 * The job states in the table core_scheduler_job.
 */
final readonly class JobStateStore
{
    public const string TABLE = 'core_scheduler_job';

    public function __construct(private Persistence $persistence) {}

    /**
     * @return array<string, JobState> by job ID
     */
    public function all(): array
    {
        $states = [];
        foreach ($this->persistence->fetchAll('SELECT job_id, next_run_at, failures FROM '.self::TABLE) as $row) {
            $jobId = $row['job_id'];
            if (!is_string($jobId)) {
                continue;
            }
            $states[$jobId] = new JobState($jobId, StoredTime::fromStored($row['next_run_at']), is_numeric($row['failures']) ? (int) $row['failures'] : 0);
        }

        return $states;
    }

    public function save(JobState $state, int $ranAt): void
    {
        $this->persistence->executeStatement(
            'REPLACE INTO '.self::TABLE.' (job_id, next_run_at, last_run_at, failures) VALUES (?, ?, ?, ?)',
            [$state->jobId, StoredTime::toStored($state->nextRunAt), StoredTime::toStored($ranAt), $state->failures],
        );
    }
}
