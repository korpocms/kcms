<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * What the store filters assignments by. Every text occurs in a name or
 * is the Kürzel; no excluded text starts a word of a name or is the
 * Kürzel. Each filter holds by ID: members by reference, semesters and
 * positions by their own IDs.
 */
final readonly class AssignmentCriteria
{
    /**
     * @param list<AssignmentText> $texts
     * @param list<AssignmentText> $excluded
     * @param list<ValueFilter>    $memberRefs member references
     * @param list<ValueFilter>    $semesters  semester IDs
     * @param list<ValueFilter>    $positions  position IDs
     * @param ?bool                $isCharge   only Chargen, only Ämter, or both (null)
     * @param list<?bool>          $discharged only Chargen discharged (true), not discharged (false) or undecided (null), or any (empty)
     * @param list<DayRange>       $starts     the semester's start
     */
    public function __construct(
        public array $texts = [],
        public array $excluded = [],
        public array $memberRefs = [],
        public array $semesters = [],
        public array $positions = [],
        public ?bool $isCharge = null,
        public array $discharged = [],
        public array $starts = [],
    ) {}
}
