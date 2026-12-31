<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The step of an update that failed, in the order of the update run
 * (ADR 018).
 */
enum FailedUpdateStep
{
    case Download;

    case Extract;

    case Check;

    case Place;

    case Pause;

    case Snapshot;

    case Migrate;

    case Activate;

    case Verify;
}
