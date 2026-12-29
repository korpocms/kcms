<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

enum ChangeSlugRefused implements ChangeSlugFailure
{
    /** No page has this ID. */
    case UnknownPage;

    /** The slug is empty, too long, or has other characters than lower-case letters, digits, and inner hyphens. */
    case SlugMalformed;

    /** The address belongs to another part of KCMS (ADR 021). */
    case SlugReserved;

    /** Another page has the slug. */
    case SlugTaken;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
