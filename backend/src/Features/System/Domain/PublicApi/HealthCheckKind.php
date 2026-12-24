<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The checks of the Health page (ADR 045).
 */
enum HealthCheckKind
{
    /** Less than 1% of the requests of the hour got a 5xx status. */
    case ServerErrors;

    /** The p95 of an operation stayed within its budget. */
    case Budget;

    /** The peak of parallel requests stayed at or below the worker limit. */
    case WorkerLimit;
}
