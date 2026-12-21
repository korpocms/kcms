<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

/**
 * Which jobs are due and when the next one is, from the intervals of the
 * registered jobs and their stored states. A job without a state has never
 * run and is due at once.
 */
final class Schedule
{
    private function __construct() {}

    /**
     * @param array<string, int>      $intervals the interval of each registered job, by job ID
     * @param array<string, JobState> $states    by job ID
     *
     * @return list<string> the IDs of the due jobs, in the order of $intervals
     */
    public static function dueJobIds(array $intervals, array $states, int $now): array
    {
        $due = [];
        foreach (array_keys($intervals) as $jobId) {
            if (($states[$jobId]->nextRunAt ?? $now) <= $now) {
                $due[] = (string) $jobId;
            }
        }

        return $due;
    }

    /**
     * The time the first job is due; $now if one is due already or has
     * never run.
     *
     * @param array<string, int>      $intervals the interval of each registered job, by job ID
     * @param array<string, JobState> $states    by job ID
     */
    public static function nextDueAt(array $intervals, array $states, int $now): int
    {
        $next = $now + RetryDelay::MAX_SECONDS;
        foreach (array_keys($intervals) as $jobId) {
            $next = min($next, $states[$jobId]->nextRunAt ?? $now);
        }

        return max($now, $next);
    }

    /**
     * A fingerprint of the registered jobs. When it changes, for example
     * after an update adds a job, the cached due time no longer applies.
     *
     * @param array<string, int> $intervals the interval of each registered job, by job ID
     */
    public static function fingerprint(array $intervals): string
    {
        ksort($intervals);

        return hash('sha256', (string) json_encode($intervals));
    }
}
