<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the update pause file in tmp/ could not be read.
 */
enum UpdatePauseFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;
}
