<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\PositionsFailure;
use Kcms\Features\DistributionLists\Domain\Extensions\StatusesFailure;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\ListDraft;
use Kcms\Features\DistributionLists\Domain\Model\Person;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Kcms\Features\DistributionLists\Domain\Ports\DeleteListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetSubjectFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ListStore;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SnapshotFailure;

/**
 * The Verteiler of the association (PRD 014): their fields and rules, and
 * which current members are on each.
 */
final readonly class DistributionLists
{
    public function __construct(
        private ListStore $store,
        private MemberFacts $facts,
    ) {}

    /**
     * @return list<CountedList>|OverviewFailure by name
     */
    #[\NoDiscard]
    public function overview(): array|OverviewFailure
    {
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return OverviewFailure::DatabaseFailed;
        }
        $people = $this->people();
        if (null === $people) {
            return OverviewFailure::MembersUnavailable;
        }

        return array_map(static fn (DistributionList $list): CountedList => new CountedList($list, Membership::of($list, $snapshot)->count($people)), $snapshot->lists);
    }

    #[\NoDiscard]
    public function details(string $listId): DetailsFailure|ListDetails
    {
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return DetailsFailure::DatabaseFailed;
        }
        $list = $snapshot->find($listId);
        if (null === $list) {
            return DetailsFailure::UnknownList;
        }
        $members = $this->facts->members();
        $statuses = $this->facts->statuses();
        $positions = $this->facts->positions();
        if ($members instanceof MembersFailure || $statuses instanceof StatusesFailure || $positions instanceof PositionsFailure) {
            return DetailsFailure::MembersUnavailable;
        }

        return new ListDetails($list, self::listed($list, $snapshot, $members), $statuses, $positions);
    }

    /**
     * The current members on the Verteiler.
     *
     * @return list<string>|MemberRefsFailure
     */
    #[\NoDiscard]
    public function memberRefs(string $listId): array|MemberRefsFailure
    {
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return MemberRefsFailure::DatabaseFailed;
        }
        $list = $snapshot->find($listId);
        if (null === $list) {
            return MemberRefsFailure::UnknownList;
        }
        $people = $this->people();
        if (null === $people) {
            return MemberRefsFailure::MembersUnavailable;
        }

        return array_map(static fn (Person $person): string => $person->memberRef, Membership::of($list, $snapshot)->on($people));
    }

    /**
     * Creates a Verteiler when the ID is null, otherwise replaces the
     * fields and rules of the one with the ID. The name is trimmed, and an
     * empty description is none. A status the draft leaves out gets the
     * rule "Nie", a position it leaves out has none; a rule for a status
     * or position that no longer exists is dropped.
     */
    #[\NoDiscard]
    public function save(?string $listId, ListDraft $draft): ListDetails|SaveFailure
    {
        $name = trim($draft->name);
        if ('' === $name) {
            return SaveFailure::NameEmpty;
        }
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return SaveFailure::DatabaseFailed;
        }
        if (null !== $listId && null === $snapshot->find($listId)) {
            return SaveFailure::UnknownList;
        }
        $members = $this->facts->members();
        $statuses = $this->facts->statuses();
        $positions = $this->facts->positions();
        if ($members instanceof MembersFailure || $statuses instanceof StatusesFailure || $positions instanceof PositionsFailure) {
            return SaveFailure::MembersUnavailable;
        }
        $id = $listId ?? Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveFailure::RandomnessFailed;
        }
        $description = trim($draft->description ?? '');
        $list = new DistributionList($id, $name, '' === $description ? null : $description, $draft->hidden, self::effectiveRules($draft, $statuses, $positions));

        return match ($this->store->save($list, null === $listId)) {
            null => new ListDetails($list, self::listed($list, $snapshot, $members), $statuses, $positions),
            SaveListFailure::NameTaken => SaveFailure::NameTaken,
            SaveListFailure::DatabaseFailed => SaveFailure::DatabaseFailed,
        };
    }

    #[\NoDiscard]
    public function delete(string $listId): ?DeleteFailure
    {
        return match ($this->store->delete($listId)) {
            null => null,
            DeleteListFailure::UnknownList => DeleteFailure::UnknownList,
            DeleteListFailure::DatabaseFailed => DeleteFailure::DatabaseFailed,
        };
    }

    /**
     * Removes the rules for a deleted status.
     */
    #[\NoDiscard]
    public function forgetStatus(string $statusId): ?ForgetStatusFailure
    {
        return match ($this->store->forgetSubject(RuleSubject::status($statusId))) {
            null => null,
            ForgetSubjectFailure::DatabaseFailed => ForgetStatusFailure::DatabaseFailed,
        };
    }

    /**
     * Those of the members who are on the list, in the same order.
     *
     * @param list<ListMember> $members
     *
     * @return list<ListedMember>
     */
    private static function listed(DistributionList $list, Snapshot $snapshot, array $members): array
    {
        $membership = Membership::of($list, $snapshot);
        $standings = array_map(static fn (ListMember $member): ListedMember => new ListedMember($member, $membership->standing(self::person($member))), $members);

        return array_values(array_filter($standings, static fn (ListedMember $listed): bool => $listed->standing->isOnList));
    }

    /**
     * The rules worth storing: one per existing status and position, the
     * last given, without "Nie", which is the same as none.
     *
     * @param list<ListStatus>   $statuses
     * @param list<ListPosition> $positions
     *
     * @return list<SubjectRule>
     */
    private static function effectiveRules(ListDraft $draft, array $statuses, array $positions): array
    {
        $subjects = [
            ...array_map(static fn (ListStatus $status): RuleSubject => RuleSubject::status($status->id), $statuses),
            ...array_map(static fn (ListPosition $position): RuleSubject => RuleSubject::position($position->id), $positions),
        ];
        $rules = [];
        foreach ($subjects as $subject) {
            $rule = array_find(array_reverse($draft->rules), static fn (SubjectRule $rule): bool => $rule->subject->equals($subject));
            if (null !== $rule && Rule::Never !== $rule->rule) {
                $rules[] = $rule;
            }
        }

        return $rules;
    }

    private static function person(ListMember $member): Person
    {
        return new Person($member->memberRef, $member->statusId, $member->positionIds);
    }

    /**
     * The current members, or null if they could not be read, which the
     * public methods map to their own failure.
     *
     * @return null|list<Person>
     */
    private function people(): ?array
    {
        $members = $this->facts->members();

        return $members instanceof MembersFailure ? null : array_map(self::person(...), $members);
    }
}
