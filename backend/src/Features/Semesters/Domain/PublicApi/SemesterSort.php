<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * How semesters found by a search are sorted.
 */
enum SemesterSort
{
    /** The best match first, then the newest; without words, newest first. */
    case Relevance;

    /** By the start, in the query's direction. */
    case Start;
}
