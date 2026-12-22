<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum ReadSetupRecordFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is no array literal, or an entry is missing or invalid. */
    case FileInvalid;
}
