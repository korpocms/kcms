<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the performance retention could not be read from config/instance.php.
 */
enum PerformanceRetentionDaysFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;

    /** "performanceRetentionDays" is no positive integer. */
    case EntryInvalid;
}
