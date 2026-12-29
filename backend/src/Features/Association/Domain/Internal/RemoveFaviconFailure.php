<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum RemoveFaviconFailure implements Failure
{
    /** The favicon could not be read or removed; the error is logged. */
    case StorageFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** config/instance.php cannot be read; the failure is logged. */
    case ConfigurationFailed;
}
