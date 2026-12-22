<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum PhotoRefused implements PhotoFailure
{
    /** No member has this ID, or the caller may not see the member (ADR 039). */
    case UnknownMember;

    /** The member has no photo. */
    case NoPhoto;

    /** The database or the file storage could not be used; the error is logged. */
    case Unavailable;
}
