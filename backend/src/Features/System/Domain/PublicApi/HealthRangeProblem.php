<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * What is wrong with a range of the Health page.
 */
enum HealthRangeProblem
{
    /** The start is no date and time in RFC 3339 form. */
    case FromInvalid;

    /** The start is no whole hour in UTC. */
    case FromNotWholeHour;

    /** The end is no date and time in RFC 3339 form. */
    case ToInvalid;

    /** The end is no whole hour in UTC. */
    case ToNotWholeHour;

    case ToNotAfterFrom;

    /** The range spans more than HealthRange::MAX_DAYS days. */
    case TooLong;
}
