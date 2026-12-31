<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Why an update is not installed.
 */
enum InstallUpdateRefused implements InstallUpdateFailure
{
    /** It is not the update to install (any more), such as after a newer version was found. */
    case Superseded;

    /** It or another update is requested or under way. */
    case AlreadyRunning;

    /** This server does not run the PHP version it needs. */
    case Unsuitable;

    /** The updates could not be read or changed; the error is logged. */
    case UpdatesUnavailable;
}
