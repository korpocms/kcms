<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum OverviewFailure implements Failure
{
    case ModeUnreadable;

    case SourcesUnavailable;

    case UpdatesUnavailable;
}
