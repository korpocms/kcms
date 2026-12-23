<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * What the store filters semesters by: every text occurs in the name, no
 * excluded text starts a word of it, and the start and end lie in every
 * range. The newest semester has no end and counts as not ended.
 */
final readonly class SemesterCriteria
{
    /**
     * @param list<string>   $texts
     * @param list<string>   $excluded
     * @param list<DayRange> $starts
     * @param list<DayRange> $ends
     */
    public function __construct(
        public array $texts = [],
        public array $excluded = [],
        public array $starts = [],
        public array $ends = [],
    ) {}
}
