<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The section "Verteiler" of a member's profile (PRD 014).
 */
final readonly class ListsProfileView
{
    /**
     * @param bool                  $isOwn   whether it is the caller's own member
     * @param bool                  $canEdit whether the caller may join and leave the lists that allow it
     * @param list<ProfileListView> $lists   by name
     */
    public function __construct(
        public bool $isOwn,
        public bool $canEdit,
        public array $lists,
    ) {}
}
