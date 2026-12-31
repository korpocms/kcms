<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The rule of a Verteiler for one position, never "Nie".
 */
final readonly class PositionRuleView
{
    public function __construct(
        public string $positionId,
        public string $positionName,
        public ListRule $rule,
    ) {}
}
