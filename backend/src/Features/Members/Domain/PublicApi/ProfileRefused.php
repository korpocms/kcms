<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum ProfileRefused implements ProfileFailure
{
    /** No ID was given and no member is linked to the caller's account. */
    case NoOwnMember;

    /** No member has this ID. */
    case UnknownMember;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
