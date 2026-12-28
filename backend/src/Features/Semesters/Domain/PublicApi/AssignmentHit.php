<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * An assignment a search found: the member held the position in the
 * semester. The start is in the form YYYY-MM-DD. The member's name is
 * empty if the member is gone. The score says how well the names matched
 * the words (ADR 044), null when the query has none. isDischarged is null
 * while the Convent has not decided.
 */
final readonly class AssignmentHit
{
    public function __construct(
        public string $semesterId,
        public string $semesterName,
        public string $startsOn,
        public string $positionId,
        public string $positionName,
        public ?string $abbreviation,
        public bool $isCharge,
        public string $memberId,
        public string $memberName,
        public ?bool $isDischarged,
        public ?Score $score,
        public AssignmentHighlights $highlights,
    ) {}
}
