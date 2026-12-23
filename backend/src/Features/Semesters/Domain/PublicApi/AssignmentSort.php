<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * How assignments found by a search are sorted.
 */
enum AssignmentSort
{
    /** The best match first, then the newest semester; without words, as Semester descending. */
    case Relevance;

    /** By the semester's start, then the position's sort order. */
    case Semester;

    /** By the position's sort order and name, then the newest semester. */
    case Position;

    /** By the member's name, then the newest semester. */
    case Member;
}
