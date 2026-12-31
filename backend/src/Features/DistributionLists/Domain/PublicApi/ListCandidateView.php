<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A current member who can be added to a Verteiler by hand.
 */
final readonly class ListCandidateView
{
    /**
     * @param string  $name       the first and last name
     * @param ?string $statusName the status on today's date, null without one
     */
    public function __construct(
        public string $memberRef,
        public string $name,
        public ?string $statusName,
    ) {}
}
