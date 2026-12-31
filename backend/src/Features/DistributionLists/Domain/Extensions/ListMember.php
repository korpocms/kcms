<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * A member who counts as a member today and can be on a Verteiler.
 */
final readonly class ListMember
{
    /**
     * @param string       $name        the first and last name
     * @param ?string      $statusId    the status on today's date, null without one
     * @param list<string> $positionIds the positions held today, during a handover
     *                                  those of both semesters (PRD 005)
     */
    public function __construct(
        public string $memberRef,
        public string $name,
        public ?string $statusId,
        public array $positionIds,
    ) {}
}
