<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Model;

/**
 * A Verteiler: a named list of people whose members follow from its rules
 * (PRD 014). A status without a rule has the rule "Nie"; a position
 * without one adds nothing.
 */
final readonly class DistributionList
{
    /**
     * @param bool              $hidden whether it is missing from the members' profiles
     * @param list<SubjectRule> $rules  at most one per status and position
     */
    public function __construct(
        public string $id,
        public string $name,
        public ?string $description,
        public bool $hidden,
        public array $rules,
    ) {}

    /**
     * The rule for the status or position, "Nie" without one.
     */
    public function ruleFor(RuleSubject $subject): Rule
    {
        foreach ($this->rules as $rule) {
            if ($rule->subject->equals($subject)) {
                return $rule->rule;
            }
        }

        return Rule::Never;
    }
}
