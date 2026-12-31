<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A Verteiler with its rules.
 */
final readonly class ListView
{
    /**
     * @param list<StatusRuleView> $statusRules every status in the configured order
     */
    public function __construct(
        public ListSummary $summary,
        public array $statusRules,
    ) {}
}
