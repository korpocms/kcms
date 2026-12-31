<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListPosition;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFailure;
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
use Kcms\Features\DistributionLists\Domain\Ports\ForgetMemberFailure as StoreForgetMemberFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetSubjectFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ListStore;
use Kcms\Features\DistributionLists\Domain\Ports\SaveChoiceFailure as StoreSaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveEntryFailure as StoreSaveEntryFailure;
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

        return self::detailsOf($list, $snapshot, $members, $statuses, $positions);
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
            null => self::detailsOf($list, $snapshot, $members, $statuses, $positions),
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
     * The Verteiler on the member's profile: every one whose rule for the
     * member is not "Nie", except hidden ones. A member who left or died
     * has none.
     *
     * @return list<ListStanding>|ProfileFailure by name
     */
    #[\NoDiscard]
    public function profile(string $memberRef): array|ProfileFailure
    {
        $member = $this->facts->member($memberRef);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::Former => [],
                MemberFailure::UnknownMember => ProfileFailure::UnknownMember,
                MemberFailure::Denied, MemberFailure::Failed => ProfileFailure::MembersUnavailable,
            };
        }
        $snapshot = $this->store->snapshot();

        return $snapshot instanceof SnapshotFailure ? ProfileFailure::DatabaseFailed : self::onProfile($snapshot, self::person($member));
    }

    /**
     * Keeps whether the member wants to be on the Verteiler, if their rule
     * at this moment lets them choose. A Verteiler that is not on the
     * profile answers like one that does not exist, so nobody learns of a
     * hidden one.
     *
     * @return list<ListStanding>|SaveChoiceFailure the profile with the choice
     */
    #[\NoDiscard]
    public function saveChoice(string $memberRef, string $listId, bool $onList): array|SaveChoiceFailure
    {
        $member = $this->facts->member($memberRef);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::Former => SaveChoiceFailure::UnknownList,
                MemberFailure::UnknownMember => SaveChoiceFailure::UnknownMember,
                MemberFailure::Denied, MemberFailure::Failed => SaveChoiceFailure::MembersUnavailable,
            };
        }
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return SaveChoiceFailure::DatabaseFailed;
        }
        $person = self::person($member);
        $entry = array_find(self::onProfile($snapshot, $person), static fn (ListStanding $entry): bool => $entry->list->id === $listId);
        if (null === $entry) {
            return SaveChoiceFailure::UnknownList;
        }
        if (!$entry->standing->rule->allowsChoice()) {
            return SaveChoiceFailure::ChoiceNotAllowed;
        }

        return match ($this->store->saveChoice($listId, $memberRef, $onList)) {
            null => self::onProfile($snapshot->withChoice($listId, $memberRef, $onList), $person),
            StoreSaveChoiceFailure::UnknownList => SaveChoiceFailure::UnknownList,
            StoreSaveChoiceFailure::DatabaseFailed => SaveChoiceFailure::DatabaseFailed,
        };
    }

    /**
     * Adds the member to the Verteiler by hand or removes them, if their
     * rule at this moment is "Von Hand". Doing so again changes nothing.
     *
     * @return ListDetails|SaveEntryFailure the Verteiler with the change
     */
    #[\NoDiscard]
    public function saveEntry(string $listId, string $memberRef, bool $isEntered): ListDetails|SaveEntryFailure
    {
        $snapshot = $this->store->snapshot();
        if ($snapshot instanceof SnapshotFailure) {
            return SaveEntryFailure::DatabaseFailed;
        }
        $list = $snapshot->find($listId);
        if (null === $list) {
            return SaveEntryFailure::UnknownList;
        }
        $members = $this->facts->members();
        $statuses = $this->facts->statuses();
        $positions = $this->facts->positions();
        if ($members instanceof MembersFailure || $statuses instanceof StatusesFailure || $positions instanceof PositionsFailure) {
            return SaveEntryFailure::MembersUnavailable;
        }
        // Who is no current member is asked for once more, to say why.
        $member = array_find($members, static fn (ListMember $member): bool => $member->memberRef === $memberRef) ?? $this->facts->member($memberRef);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::Former => SaveEntryFailure::FormerMember,
                MemberFailure::UnknownMember => SaveEntryFailure::UnknownMember,
                MemberFailure::Denied, MemberFailure::Failed => SaveEntryFailure::MembersUnavailable,
            };
        }
        if (!Membership::of($list, $snapshot)->standing(self::person($member))->rule->allowsEntry()) {
            return SaveEntryFailure::EntryNotAllowed;
        }

        return match ($this->store->saveEntry($listId, $memberRef, $isEntered)) {
            null => self::detailsOf($list, $snapshot->withEntry($listId, $memberRef, $isEntered), $members, $statuses, $positions),
            StoreSaveEntryFailure::UnknownList => SaveEntryFailure::UnknownList,
            StoreSaveEntryFailure::DatabaseFailed => SaveEntryFailure::DatabaseFailed,
        };
    }

    /**
     * Removes what a deleted member chose and where they were added by
     * hand.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        return match ($this->store->forgetMember($memberRef)) {
            null => null,
            StoreForgetMemberFailure::DatabaseFailed => ForgetMemberFailure::DatabaseFailed,
        };
    }

    /**
     * @return list<ListStanding>
     */
    private static function onProfile(Snapshot $snapshot, Person $person): array
    {
        $standings = array_map(static fn (DistributionList $list): ListStanding => new ListStanding($list, Membership::of($list, $snapshot)->standing($person)), $snapshot->lists);

        return array_values(array_filter($standings, static fn (ListStanding $entry): bool => !$entry->list->hidden && Rule::Never !== $entry->standing->rule));
    }

    /**
     * The Verteiler with who of the members is on it and who can be added
     * by hand, both in the order of the members.
     *
     * @param list<ListMember>   $members
     * @param list<ListStatus>   $statuses
     * @param list<ListPosition> $positions
     */
    private static function detailsOf(DistributionList $list, Snapshot $snapshot, array $members, array $statuses, array $positions): ListDetails
    {
        $membership = Membership::of($list, $snapshot);
        $listed = [];
        $candidates = [];
        foreach ($members as $member) {
            $standing = $membership->standing(self::person($member));
            if ($standing->isOnList) {
                $listed[] = new ListedMember($member, $standing);
            } elseif ($standing->rule->allowsEntry()) {
                $candidates[] = $member;
            }
        }

        return new ListDetails($list, $listed, $candidates, $statuses, $positions);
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
