<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveChoiceFailure implements Failure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** No Verteiler on the member's profile has this ID: there is none, it is hidden, or the member's rule is "Nie". */
    case UnknownList;

    /** The member's rule is neither "Abmeldbar" nor "Anmeldbar". */
    case ChoiceNotAllowed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members or their positions could not be read. */
    case MembersUnavailable;
}
