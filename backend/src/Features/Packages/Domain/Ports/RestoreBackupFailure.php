<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the snapshot could not be restored. The details of the database
 * cases are logged where they happen.
 */
enum RestoreBackupFailure implements Failure
{
    /** The database did not list its tables. */
    case TablesNotListed;

    case FileNotOpened;

    /** The file does not start with the guard line of a snapshot. */
    case NotASnapshot;

    case InvalidLine;

    case InvalidTableLine;

    case InvalidTableName;

    case InvalidColumnName;

    case InvalidValue;

    /** The file ends before the line that closes the snapshot. */
    case Incomplete;

    /** The database refused a statement. */
    case DatabaseFailed;
}
