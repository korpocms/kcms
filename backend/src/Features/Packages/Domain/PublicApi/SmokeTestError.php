<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The cases without data.
 */
enum SmokeTestError implements RunSmokeTestFailure
{
    /** The new code crashed; the error is logged where it happens. */
    case Crashed;

    /** The configuration of the installation is invalid; the reason is in the PHP error log. */
    case ConfigurationInvalid;

    /** The system has no randomness to start the new code with. */
    case RandomnessUnavailable;

    /** The database is not configured or does not answer. */
    case DatabaseUnreachable;

    /** The state of the core migrations cannot be read: their directory is missing. */
    case MigrationsDirectoryMissing;

    /** The state of the core migrations cannot be read: a migration file is invalid. */
    case MigrationsInvalid;

    /** The state of the core migrations cannot be read: the database failed. */
    case MigrationsDatabaseFailed;

    /** The instance origins cannot be read: their file is unreadable. */
    case OriginsFileUnreadable;

    /** The instance origins cannot be read: their file is malformed. */
    case OriginsFileMalformed;

    /** The instance origins cannot be read: an entry is invalid. */
    case OriginsEntryInvalid;
}
