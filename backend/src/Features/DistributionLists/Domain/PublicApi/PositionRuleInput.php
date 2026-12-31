<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The rule to save for one position. "Nie" is the same as no rule: a
 * position only ever adds people.
 */
final readonly class PositionRuleInput
{
    public function __construct(
        public string $positionId,
        public ListRule $rule,
    ) {}
}
