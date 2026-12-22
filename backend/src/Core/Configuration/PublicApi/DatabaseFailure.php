<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the database settings could not be read from config/database.php or,
 * in the development release, from the DB_* environment variables.
 */
enum DatabaseFailure implements Failure
{
    /** The file exists, but cannot be read. */
    case FileUnreadable;

    /** The file is not a PHP file that returns an array literal. */
    case FileMalformed;

    /** An entry is missing, has the wrong type, or the settings are invalid. */
    case FileInvalid;

    /** The DB_* environment variables of the development release hold invalid settings. */
    case EnvironmentInvalid;
}
