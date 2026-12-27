<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * What the store filters semesters by: every text matches the name in
 * one of its spellings, no excluded text does, and the start and end lie
 * in every range. The newest semester has no end and counts as not ended.
 */
final readonly class SemesterCriteria
{
    /**
     * @param list<SemesterText> $texts
     * @param list<SemesterText> $excluded
     * @param list<DayRange>     $starts
     * @param list<DayRange>     $ends
     */
    public function __construct(
        public array $texts = [],
        public array $excluded = [],
        public array $starts = [],
        public array $ends = [],
    ) {}
}
