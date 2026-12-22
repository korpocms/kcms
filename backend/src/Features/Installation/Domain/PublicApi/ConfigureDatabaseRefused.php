<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

enum ConfigureDatabaseRefused implements ConfigureDatabaseFailure
{
    case ClaimMissing;
    case SetupFinished;

    /** Host, database name, or user is empty, or the port is not between 1 and 65535. */
    case InvalidConnection;

    /** The setup record, the setup code file, or the configuration could not be read or written; the error is logged. */
    case StorageFailed;
}
