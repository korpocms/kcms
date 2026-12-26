<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum ContactsUnavailable implements ContactsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The feature that knows how members are related could not read it. */
    case RelationsUnavailable;
}
