<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

enum TestDatabaseError implements TestDatabaseFailure
{
    /** config/cache.php cannot be read; the details are logged. */
    case ConfigurationInvalid;
}
