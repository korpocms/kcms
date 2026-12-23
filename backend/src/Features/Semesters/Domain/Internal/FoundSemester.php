<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Semesters\Domain\Model\Semester;

/**
 * A semester a search found, with how well its name matched. Without
 * search words there is no score.
 */
final readonly class FoundSemester
{
    /**
     * @param list<array{int, int}> $highlights in the name, as WordMatch gives them
     */
    public function __construct(
        public Semester $semester,
        public ?Score $score,
        public array $highlights,
    ) {}
}
