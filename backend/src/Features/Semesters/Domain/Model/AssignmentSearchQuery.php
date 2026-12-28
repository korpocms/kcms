<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * A search for who held which position in which semester (PRD 011).
 * Every word and phrase must match the position's name or Kürzel, the
 * semester's name, or the member's name; no excluded text may. Every
 * filter must hold: members and semesters by name, positions by name or
 * exact Kürzel.
 */
final readonly class AssignmentSearchQuery
{
    /**
     * @param list<string>      $words
     * @param list<string>      $phrases    texts with spaces that must occur as a whole
     * @param list<string>      $excluded   words and phrases
     * @param list<ValueFilter> $members    member names
     * @param list<ValueFilter> $semesters  semester names
     * @param list<ValueFilter> $positions  position names or Kürzel
     * @param ?bool             $isCharge   only Chargen, only Ämter, or both (null)
     * @param list<?bool>       $discharged only Chargen discharged (true), not discharged (false) or undecided (null), or any (empty)
     * @param list<DayRange>    $starts     the semester's start
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public array $members = [],
        public array $semesters = [],
        public array $positions = [],
        public ?bool $isCharge = null,
        public array $discharged = [],
        public array $starts = [],
        public AssignmentOrder $order = AssignmentOrder::Relevance,
        public bool $descending = true,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}
