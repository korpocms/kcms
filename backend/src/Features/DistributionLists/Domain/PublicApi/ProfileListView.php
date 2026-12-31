<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A Verteiler on a member's profile.
 */
final readonly class ProfileListView
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $description,
        public bool $isOnList,
        public ListControl $control,
        public ProfileReason $reason,
    ) {}
}
