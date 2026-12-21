<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum RestoreSnapshotFailure implements Failure
{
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

    /** The database refused a statement; the error is logged. */
    case DatabaseFailed;
}
