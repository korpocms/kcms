<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum AddParticipantsFailure implements Failure
{
    /** No Chargiertermin has this ID. */
    case UnknownDate;

    /** The Chargiertermin is cancelled, so nobody can be added. */
    case Cancelled;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
