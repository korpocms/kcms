<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the client of this installation could not be configured.
 */
enum ForInstallationFailure implements Failure
{
    /** config/instance.php exists, but cannot be read. */
    case InstanceFileUnreadable;

    /** config/instance.php is not a PHP file that returns an array literal. */
    case InstanceFileMalformed;

    /** "origins" in config/instance.php is no list of strings. */
    case InstanceOriginsInvalid;

    /** config/network.php exists, but cannot be read. */
    case NetworkFileUnreadable;

    /** config/network.php is not a PHP file that returns an array literal. */
    case NetworkFileMalformed;

    /** "allowedPrivateHosts" in config/network.php is no list of host names. */
    case AllowedPrivateHostsInvalid;
}
