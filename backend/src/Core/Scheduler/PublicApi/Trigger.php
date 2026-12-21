<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\PublicApi;

/**
 * What starts a scheduler run (ADR 033).
 */
enum Trigger
{
    /**
     * An ordinary request, after its response, or the browser's
     * v1/system.tick. It runs only when the due check says so, and backs
     * off while cron runs.
     */
    case Request;

    /** The cron script. It records that cron runs, then runs due work. */
    case Cron;

    /**
     * An administrator who runs the due jobs now. It skips the cached due
     * time and reads the state of every job.
     */
    case Manual;
}
