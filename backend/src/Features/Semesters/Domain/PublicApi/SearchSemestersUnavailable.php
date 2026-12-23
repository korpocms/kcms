<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

enum SearchSemestersUnavailable implements SearchSemestersFailure
{
    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
