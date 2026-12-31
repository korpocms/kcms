<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The rule of a Verteiler for one status.
 */
final readonly class StatusRuleView
{
    public function __construct(
        public string $statusId,
        public string $statusName,
        public ListRule $rule,
    ) {}
}
