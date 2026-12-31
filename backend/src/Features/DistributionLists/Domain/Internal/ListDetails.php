<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;

/**
 * A Verteiler with its number of members and the statuses its rules can
 * be set for.
 */
final readonly class ListDetails
{
    /**
     * @param list<ListStatus> $statuses in the configured order
     */
    public function __construct(
        public CountedList $counted,
        public array $statuses,
    ) {}
}
