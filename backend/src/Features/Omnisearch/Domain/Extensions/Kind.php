<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * A kind of search result (PRD 011, "Search finds four kinds of results").
 */
enum Kind: string
{
    case Member = 'member';
    case Semester = 'semester';

    /** A Charge someone held in a semester. */
    case Charge = 'charge';

    /** An Amt someone held in a semester. */
    case Office = 'office';

    /** A file or a folder of the Dateiablage. */
    case File = 'file';
}
