<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

enum MigrateFailure implements Failure
{
    case ClaimMissing;
    case SetupFinished;

    /** The database step has not finished. */
    case DatabaseNotConfigured;

    /** The setup record, the setup code file, or the configuration could not be read or written; the error is logged. */
    case StorageFailed;

    /** A migration failed; the error is logged. */
    case MigrationFailed;
}
