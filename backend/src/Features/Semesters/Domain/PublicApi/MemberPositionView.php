<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A position a member held in a semester. The days are in the form
 * YYYY-MM-DD; the semester is current when it is the latest that has
 * started.
 */
final readonly class MemberPositionView
{
    public function __construct(
        public string $semesterName,
        public string $startsOn,
        public string $positionId,
        public string $positionName,
        public bool $isCharge,
        public bool $isDischarged,
        public bool $isCurrent,
    ) {}
}
