<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a setup step after the claim cannot start.
 */
enum ClaimedRecordFailure implements Failure
{
    case ClaimMissing;
    case SetupFinished;

    /** The setup record could not be read; the error is logged. */
    case StorageFailed;
}
