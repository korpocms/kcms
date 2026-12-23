<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * What the store filters assignments by. Every text occurs in a name or
 * is the Kürzel; no excluded text starts a word of a name or is the
 * Kürzel. Each filter holds: members by reference, semesters by a word
 * start of the name, positions by a word start of the name or the exact
 * Kürzel, ignoring case.
 */
final readonly class AssignmentCriteria
{
    /**
     * @param list<AssignmentText> $texts
     * @param list<AssignmentText> $excluded
     * @param list<ValueFilter>    $memberRefs member references
     * @param list<ValueFilter>    $semesters  semester names
     * @param list<ValueFilter>    $positions  position names or Kürzel
     * @param ?bool                $isCharge   only Chargen, only Ämter, or both (null)
     * @param ?bool                $discharged only Chargen discharged or not, or any (null)
     * @param list<DayRange>       $starts     the semester's start
     */
    public function __construct(
        public array $texts = [],
        public array $excluded = [],
        public array $memberRefs = [],
        public array $semesters = [],
        public array $positions = [],
        public ?bool $isCharge = null,
        public ?bool $discharged = null,
        public array $starts = [],
    ) {}
}
