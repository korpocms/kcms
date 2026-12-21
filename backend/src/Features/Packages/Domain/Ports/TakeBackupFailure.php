<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the snapshot could not be taken. The details of the database cases
 * are logged where they happen.
 */
enum TakeBackupFailure implements Failure
{
    /** The database did not list its tables. */
    case TablesNotListed;

    case FileNotOpened;

    /** A write failed; the disk may be full. */
    case FileNotWritten;

    case InvalidTableName;

    case DefinitionMissing;

    case UnexpectedColumnList;

    /** A value of a row cannot be written as JSON. */
    case ValueNotEncoded;

    /** The database refused a query. */
    case DatabaseFailed;
}
