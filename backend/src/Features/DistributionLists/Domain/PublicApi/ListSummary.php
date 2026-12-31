<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A Verteiler with how many current members are on it.
 */
final readonly class ListSummary
{
    /**
     * @param bool $hidden whether it is missing from the members' profiles
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $description,
        public bool $hidden,
        public int $memberCount,
    ) {}
}
