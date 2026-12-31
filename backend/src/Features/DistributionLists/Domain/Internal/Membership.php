<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\Person;
use Kcms\Features\DistributionLists\Domain\Model\Reason;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\Standing;
use Kcms\Features\DistributionLists\Domain\Model\SubjectKind;

/**
 * Who is on a Verteiler (PRD 014). It is computed from the status and the
 * positions a member has today and never stored: of the rules for them,
 * the firmest counts. What the member chose and what was added by hand
 * counts only while that rule allows this kind of change. A rule for a
 * status or position nobody has any more has no effect.
 */
final readonly class Membership
{
    /**
     * @param array<string, bool> $choices by member: whether the member joined or left
     * @param array<string, true> $entries the members added by hand
     */
    public function __construct(
        private DistributionList $list,
        private array $choices,
        private array $entries,
    ) {}

    public static function of(DistributionList $list, Snapshot $snapshot): self
    {
        return new self($list, $snapshot->choices[$list->id] ?? [], $snapshot->entries[$list->id] ?? []);
    }

    public function standing(Person $person): Standing
    {
        $rule = Rule::Never;
        $subject = null;
        foreach ($person->subjects() as $candidate) {
            $candidateRule = $this->list->ruleFor($candidate);
            if ($candidateRule->isFirmerThan($rule)) {
                $rule = $candidateRule;
                $subject = $candidate;
            }
        }
        $byRule = match ($subject?->kind) {
            SubjectKind::Status => Reason::StatusRule,
            SubjectKind::Position => Reason::PositionRule,
            null => Reason::NoRule,
        };
        $choice = $this->choices[$person->memberRef] ?? null;
        $isEntered = isset($this->entries[$person->memberRef]);

        return match ($rule) {
            Rule::Always => new Standing($rule, $subject, true, $byRule),
            Rule::OptOut => new Standing($rule, $subject, $choice ?? true, null === $choice ? $byRule : Reason::OwnChoice),
            Rule::OptIn => new Standing($rule, $subject, $choice ?? false, null === $choice ? $byRule : Reason::OwnChoice),
            Rule::ByHand => new Standing($rule, $subject, $isEntered, $isEntered ? Reason::ByHand : $byRule),
            Rule::Never => new Standing($rule, $subject, false, $byRule),
        };
    }

    /**
     * How many of the people are on the list.
     *
     * @param list<Person> $people
     */
    public function count(array $people): int
    {
        return count($this->on($people));
    }

    /**
     * Those of the people who are on the list.
     *
     * @param list<Person> $people
     *
     * @return list<Person>
     */
    public function on(array $people): array
    {
        return array_values(array_filter($people, fn (Person $person): bool => $this->standing($person)->isOnList));
    }
}
