<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum SaveRefused implements SaveFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The register has no organization with the ID. */
    case UnknownOrganization;

    /** The member already has a membership in the organization. */
    case AlreadyAffiliated;

    /** The member has no membership with the ID to change. */
    case UnknownAffiliation;

    /** The semester the membership ended in is none of the calendar. */
    case EndInvalid;

    /** A step lies after the semester the membership ended in. */
    case StepAfterEnd;

    /** The membership has more steps than one can have. */
    case TooManySteps;
}
