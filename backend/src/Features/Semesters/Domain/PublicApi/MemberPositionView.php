<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A position a member held in a semester. The days are in the form
 * YYYY-MM-DD; the end is null while the semester is the newest. The
 * semester is current when it includes today. Only a Charge has an
 * abbreviation, its Kürzel. isDischarged is null while the Convent has not
 * decided.
 */
final readonly class MemberPositionView
{
    public function __construct(
        public string $semesterId,
        public string $semesterName,
        public string $startsOn,
        public ?string $endsOn,
        public string $positionId,
        public string $positionName,
        public ?string $abbreviation,
        public bool $isCharge,
        public ?bool $isDischarged,
        public bool $isCurrent,
    ) {}
}
