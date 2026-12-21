<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * Background work that runs without a user asking for it (ADR 033).
 * Features provide jobs; App/Composition registers them with the
 * scheduler. Long work runs in steps: a job stops when its budget is
 * exhausted, keeps its progress, and returns JobResult::MoreWork, so the
 * next trigger continues it.
 */
interface Job
{
    /**
     * The stable ID that keys the job's state, such as "core.expiry". It
     * never changes between releases.
     */
    public function id(): string;

    /**
     * The seconds between the end of one completed run and the next.
     * Intervals are constants of the jobs, not settings.
     */
    public function interval(): int;

    /**
     * Does the work, or the next step of it. An exception counts as a
     * failure: it is logged and the job is retried with increasing delay.
     */
    public function run(TimeBudget $budget): JobResult;
}
