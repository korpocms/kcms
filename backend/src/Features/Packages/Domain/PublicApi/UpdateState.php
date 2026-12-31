<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Where the update that administrators see stands.
 */
enum UpdateState
{
    /** Starts by itself soon in automatic mode; can be installed in manual mode. */
    case Available;

    /** Requested and not started yet. */
    case Waiting;

    case Preparing;

    /** The last attempt failed; the site runs on the previous version. */
    case Failed;

    /** This server does not run the PHP version it needs, so it never starts. */
    case Unsuitable;
}
