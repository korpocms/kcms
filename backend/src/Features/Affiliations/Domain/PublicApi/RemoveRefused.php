<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum RemoveRefused implements RemoveFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The member has no membership with the ID. */
    case UnknownAffiliation;
}
