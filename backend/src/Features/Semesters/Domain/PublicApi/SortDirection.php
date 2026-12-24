<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The direction of a field sort.
 */
enum SortDirection
{
    case Ascending;
    case Descending;
}
