<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * How assignments found by a search are ordered.
 */
enum AssignmentOrder
{
    /** The best match first; without words, as Semester descending. */
    case Relevance;

    /** By the semester's start, then the position's sort order. */
    case Semester;

    /** By the position's sort order and name, then the newest semester. */
    case Position;

    /** By the member's name, then the newest semester. */
    case Member;
}
