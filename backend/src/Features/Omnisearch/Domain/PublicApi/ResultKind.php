<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\PublicApi;

/**
 * A kind of search result (PRD 011, "Search finds four kinds of results").
 */
enum ResultKind: string
{
    case Member = 'member';
    case Semester = 'semester';
    case Charge = 'charge';
    case Office = 'office';
    case File = 'file';
}
