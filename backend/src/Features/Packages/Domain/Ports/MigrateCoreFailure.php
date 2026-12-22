<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum MigrateCoreFailure implements Failure
{
    /** The directory of the migrations does not exist. */
    case DirectoryMissing;

    /** A migration file is invalid, or a migration aborted. */
    case MigrationFailed;

    /** The database refused a statement or could not be reached. */
    case DatabaseFailed;
}
