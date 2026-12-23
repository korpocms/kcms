<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

/**
 * One page of the assignments a search found, and how many it found.
 */
final readonly class FoundAssignments
{
    /**
     * @param list<FoundAssignment> $assignments
     */
    public function __construct(
        public array $assignments,
        public int $total,
    ) {}
}
