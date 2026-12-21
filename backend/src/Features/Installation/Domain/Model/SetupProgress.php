<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * How far the setup has come, independent of who holds the claim. The
 * values are stored in config/installation.php.
 */
enum SetupProgress: string
{
    case Started = 'started';
    case DatabaseConfigured = 'database-configured';
    case Migrated = 'migrated';
    case Installed = 'installed';
}
