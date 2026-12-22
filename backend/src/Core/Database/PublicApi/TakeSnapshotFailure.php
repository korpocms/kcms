<?php

declare(strict_types=1);

namespace Kcms\Core\Database\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum TakeSnapshotFailure implements Failure
{
    case FileNotOpened;

    /** A write failed; the disk may be full. */
    case FileNotWritten;
    case InvalidTableName;
    case DefinitionMissing;
    case UnexpectedColumnList;

    /** A value of a row cannot be written as JSON. */
    case ValueNotEncoded;

    /** The database refused a query; the error is logged. */
    case DatabaseFailed;
}
