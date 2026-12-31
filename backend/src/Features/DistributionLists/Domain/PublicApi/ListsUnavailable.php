<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

enum ListsUnavailable implements ListsFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;

    /** The members or their statuses could not be read. */
    case MembersUnavailable;
}
