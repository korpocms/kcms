<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * The state of the setup as the caller sees it. Only the claimant sees
 * the steps before the setup is finished.
 */
enum InstallationState: string
{
    case Unclaimed = 'unclaimed';
    case ClaimedByYou = 'claimed-by-you';
    case ClaimedByOther = 'claimed-by-other';
    case DatabaseConfigured = 'database-configured';
    case Migrated = 'migrated';
    case Installed = 'installed';
}
