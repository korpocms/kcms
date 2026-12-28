<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A search for who held which position in which semester (PRD 011).
 *
 * Every word and phrase must occur in the position's, the semester's, or
 * the member's name, or be the Kürzel; no excluded word or phrase may
 * start a word of these names or be the Kürzel. Every filter must hold:
 *
 * - members: a member whose name has words starting with all words of a
 *   value; if no member's has, members whose name is close to it or
 *   sounds like it,
 * - semesters: a semester whose name has a word starting with a value,
 * - positions: a position whose name has a word starting with a value,
 *   or whose Kürzel is the value, ignoring case.
 *
 * Kinds limit the result to Chargen or Ämter; empty means both.
 * Discharged, if not empty, limits it to Chargen in one of its states:
 * discharged (true), not discharged (false) or undecided (null). The semester's start must lie in every start range. The
 * direction applies to the field sorts only.
 */
final readonly class AssignmentQuery
{
    /**
     * @param list<string>       $words
     * @param list<string>       $phrases    texts that must occur as a whole, in this order
     * @param list<string>       $excluded   words and phrases
     * @param list<NameFilter>   $members
     * @param list<NameFilter>   $semesters
     * @param list<NameFilter>   $positions
     * @param list<PositionKind> $kinds
     * @param list<?bool>        $discharged
     * @param list<DateRange>    $starts
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $members = [],
        public array $semesters = [],
        public array $positions = [],
        public array $kinds = [],
        public array $discharged = [],
        public array $starts = [],
        public AssignmentSort $sort = AssignmentSort::Relevance,
        public SortDirection $direction = SortDirection::Descending,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
