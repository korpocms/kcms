<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

/**
 * One page of the semesters a search found, and how many it found.
 */
final readonly class FoundSemesters
{
    /**
     * @param list<FoundSemester> $semesters
     */
    public function __construct(
        public array $semesters,
        public int $total,
    ) {}
}
