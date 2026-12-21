<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the allowed private hosts could not be read from config/network.php.
 */
enum AllowedPrivateHostsFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;

    /** "allowedPrivateHosts" is no list of host names, each optionally with ":port". */
    case EntryInvalid;
}
