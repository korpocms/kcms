<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveFailure implements Failure
{
    /** The name is empty. */
    case NameEmpty;

    /** Another Verteiler has the name, ignoring case. */
    case NameTaken;

    /** No Verteiler has this ID. */
    case UnknownList;

    /** The system could not provide random bytes for a new ID. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members, their statuses, or the positions could not be read. */
    case MembersUnavailable;
}
