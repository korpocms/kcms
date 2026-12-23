<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The parts of an assignment's names that matched the search words, as
 * `[start, end)` ranges in UTF-16 code units of each name.
 */
final readonly class AssignmentHighlights
{
    /**
     * @param list<array{int, int}> $positionName
     * @param list<array{int, int}> $semesterName
     * @param list<array{int, int}> $memberName
     */
    public function __construct(
        public array $positionName = [],
        public array $semesterName = [],
        public array $memberName = [],
    ) {}
}
