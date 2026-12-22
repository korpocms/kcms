<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the instance origins could not be read from config/instance.php.
 */
enum InstanceOriginsFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;

    /** "origins" is no list of strings. */
    case EntryInvalid;
}
