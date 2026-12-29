<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SettingsFailure implements Failure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;

    /** The favicon could not be read; the error is logged. */
    case StorageFailed;
}
