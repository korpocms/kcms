<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A current member on a Verteiler and why they are on it.
 */
final readonly class ListMemberView
{
    /**
     * @param string  $name        the first and last name
     * @param ?string $statusName  the status on today's date, null without one
     * @param ?string $subjectName the status or position whose rule decided, null
     *                             if the member or someone else chose
     */
    public function __construct(
        public string $memberRef,
        public string $name,
        public ?string $statusName,
        public MemberReason $reason,
        public ?string $subjectName,
    ) {}
}
