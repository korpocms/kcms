<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

enum QueryRefused implements QueryFailure
{
    /** Criteria hold more than QueryCriteria::MAX_TEXTS words and phrases. */
    case TooManyTexts;

    /** A date of a range is no valid day. */
    case InvalidDate;
}
