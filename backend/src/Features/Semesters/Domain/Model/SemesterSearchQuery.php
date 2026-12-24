<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A search for semesters by their name and dates (PRD 011). Every word
 * and phrase must match the name, no excluded text may start a word of
 * it, and the start and end must lie in every range. The newest semester
 * has no end: it counts as not ended.
 */
final readonly class SemesterSearchQuery
{
    /**
     * @param list<string>   $words
     * @param list<string>   $phrases  texts with spaces that must occur as a whole
     * @param list<string>   $excluded words and phrases
     * @param list<DayRange> $starts
     * @param list<DayRange> $ends
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $starts = [],
        public array $ends = [],
        public bool $byRelevance = true,
        public bool $descending = true,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
