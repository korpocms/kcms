<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

enum SearchMembersUnavailable implements SearchMembersFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
