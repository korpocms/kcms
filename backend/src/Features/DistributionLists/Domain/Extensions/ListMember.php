<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * A member who counts as a member today and can be on a Verteiler.
 */
final readonly class ListMember
{
    /**
     * @param ?string $statusId the status on today's date, null without one
     */
    public function __construct(
        public string $memberRef,
        public ?string $statusId,
    ) {}
}
