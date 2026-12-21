<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A semester with who holds which position.
 */
final readonly class SemesterDetails
{
    /**
     * @param list<AssignmentView> $assignments
     */
    public function __construct(
        public SemesterView $semester,
        public array $assignments,
    ) {}
}
