<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why database settings were rejected.
 */
enum ParseDatabaseSettingsFailure implements Failure
{
    case EmptyHost;
    case EmptyName;
    case EmptyUser;

    /** The port is not between 1 and 65535. */
    case InvalidPort;
}
