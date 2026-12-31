<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * How a member stands to a Verteiler: the member's rule, whether it puts
 * them on the list, and why.
 */
final readonly class Standing
{
    /**
     * @param Rule         $rule    the firmest rule of the member's status and positions
     * @param ?RuleSubject $subject the status or position with that rule, null if the rule is "Nie"
     */
    public function __construct(
        public Rule $rule,
        public ?RuleSubject $subject,
        public bool $isOnList,
        public Reason $reason,
    ) {}
}
