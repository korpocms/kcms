<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The details of each case are logged where it happens.
 */
enum MigrateDatabaseFailure implements Failure
{
    /** No connection is saved. */
    case NotConfigured;

    /** config/database.php or config/cache.php cannot be read. */
    case ConfigurationInvalid;

    /** A migration failed or the database refused a statement. */
    case MigrationFailed;
}
