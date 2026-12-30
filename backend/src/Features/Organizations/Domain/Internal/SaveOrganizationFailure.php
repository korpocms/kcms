<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

enum SaveOrganizationFailure implements Failure
{
    /** No organization has the ID, the mother's ID, or the ID of the organization it merged into. */
    case UnknownOrganization;

    /** The name is blank. */
    case NameMissing;

    /** The city is blank. */
    case CityMissing;

    /** A day without a month, a date that does not exist, or a year before 1000 or after the current year. */
    case InvalidFoundingDate;

    /** Not two to four stripes, or only one of the two Perkussion colours. */
    case InvalidColours;

    /** A colour is not in the palette. */
    case UnknownColour;

    /** The organization would be its own mother, or a mother of its mother. */
    case MotherCycle;

    /** The organization merged into is set without the status merged, or is the organization itself. */
    case InvalidMergedInto;

    /** The system could not provide random bytes. */
    case RandomnessFailed;

    /** The database could not be used; the error is logged. */
    case DatabaseFailed;
}
