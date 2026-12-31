<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why an update was not requested.
 */
enum InstallFailure implements Failure
{
    /** It is not the update to install: another version took its place, it is installed, or it does not exist. */
    case Superseded;

    /** It or another update is requested or under way. */
    case AlreadyRunning;

    /** This server does not run the PHP version it needs. */
    case Unsuitable;

    /** The updates could not be read or changed; the error is logged. */
    case UpdatesUnavailable;
}
