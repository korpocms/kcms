<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Semesters\Domain\Model\Assignment;
use Kcms\Features\Semesters\Domain\Model\Position;
use Kcms\Features\Semesters\Domain\Model\Semester;

/**
 * An assignment a search found, with the member's name and how well it
 * matched. Without search words there is no score.
 */
final readonly class FoundAssignment
{
    /**
     * @param string                $memberName         empty if the member is gone
     * @param list<array{int, int}> $positionHighlights in the position's name, as WordMatch gives them
     * @param list<array{int, int}> $semesterHighlights in the semester's name
     * @param list<array{int, int}> $memberHighlights   in the member's name
     */
    public function __construct(
        public Semester $semester,
        public Position $position,
        public Assignment $assignment,
        public string $memberName,
        public ?Score $score,
        public array $positionHighlights = [],
        public array $semesterHighlights = [],
        public array $memberHighlights = [],
    ) {}
}
