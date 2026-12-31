<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * The rule of a Verteiler for one status or position.
 */
final readonly class SubjectRule
{
    public function __construct(
        public RuleSubject $subject,
        public Rule $rule,
    ) {}
}
