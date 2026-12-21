<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

enum ConfigureDatabaseRefused implements ConfigureDatabaseFailure
{
    case ClaimMissing;
    case SetupFinished;

    /** The setup record, the setup code file, or the configuration could not be read or written; the error is logged. */
    case StorageFailed;
}
