<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A search for semesters (PRD 011). Every word and phrase must match the
 * name, as the start of a word or inside one; no excluded word or phrase
 * may start a word of it. The start must lie in every start range, the
 * end in every end range. A semester ends the day before the next one
 * starts; the newest has no end and counts as not ended, so an end range
 * with only a first day includes it and one with a last day does not.
 * The direction applies to the Start sort only.
 */
final readonly class SemesterQuery
{
    /**
     * @param list<string>    $words
     * @param list<string>    $phrases  texts that must occur as a whole, in this order
     * @param list<string>    $excluded words and phrases
     * @param list<DateRange> $starts
     * @param list<DateRange> $ends
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $starts = [],
        public array $ends = [],
        public SemesterSort $sort = SemesterSort::Relevance,
        public SortDirection $direction = SortDirection::Descending,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
