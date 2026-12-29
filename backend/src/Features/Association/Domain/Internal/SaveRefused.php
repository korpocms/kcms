<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

enum SaveRefused implements SaveFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** config/instance.php cannot be read or written; the failure is logged. */
    case ConfigurationFailed;

    /** The favicon could not be read; the error is logged. */
    case StorageFailed;
}
