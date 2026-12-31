<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Model;

/**
 * Where the update that administrators see stands.
 */
enum CurrentUpdateState
{
    /** Found and not tried yet. */
    case Available;

    /** Requested by an administrator and not started yet. */
    case Waiting;

    /** The update run or a request works on it. */
    case Preparing;

    /** The last attempt failed. */
    case Failed;

    /** This server does not run the PHP version it needs. */
    case Unsuitable;
}
