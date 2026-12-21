<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Model;

/**
 * The state of the setup as one caller sees it: only the claimant sees
 * the progress before the setup is finished.
 */
enum SetupState
{
    case Unclaimed;
    case ClaimedByYou;
    case ClaimedByOther;
    case DatabaseConfigured;
    case Migrated;
    case Installed;
}
