<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The rule to save for one status.
 */
final readonly class StatusRuleInput
{
    public function __construct(
        public string $statusId,
        public ListRule $rule,
    ) {}
}
