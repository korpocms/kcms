<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

enum SearchSourceRefused implements SearchSourceFailure
{
    /** The caller may not see this kind at all, such as Chargen without semesters.view. */
    case Denied;

    /** The feature could not search, such as on a database error; the error is logged. */
    case Unavailable;

    /** A date of a range is no valid day. */
    case InvalidDate;
}
