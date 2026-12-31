<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Internal;

use Kcms\Features\DistributionLists\Domain\Extensions\ListMember;
use Kcms\Features\DistributionLists\Domain\Extensions\ListStatus;
use Kcms\Features\DistributionLists\Domain\Extensions\MemberFacts;
use Kcms\Features\DistributionLists\Domain\Extensions\MembersFailure;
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
 * how many current members are on each.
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

        return array_map(static fn (DistributionList $list): CountedList => self::counted($list, $snapshot, $people), $snapshot->lists);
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
        $people = $this->people();
        $statuses = $this->facts->statuses();
        if (null === $people || $statuses instanceof StatusesFailure) {
            return DetailsFailure::MembersUnavailable;
        }

        return new ListDetails(self::counted($list, $snapshot, $people), $statuses);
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
     * rule "Nie"; a rule for a status that no longer exists is dropped.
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
        $people = $this->people();
        $statuses = $this->facts->statuses();
        if (null === $people || $statuses instanceof StatusesFailure) {
            return SaveFailure::MembersUnavailable;
        }
        $id = $listId ?? Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveFailure::RandomnessFailed;
        }
        $description = trim($draft->description ?? '');
        $list = new DistributionList($id, $name, '' === $description ? null : $description, $draft->hidden, self::effectiveRules($draft, $statuses));

        return match ($this->store->save($list, null === $listId)) {
            null => new ListDetails(self::counted($list, $snapshot, $people), $statuses),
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
     * @param list<Person> $people
     */
    private static function counted(DistributionList $list, Snapshot $snapshot, array $people): CountedList
    {
        return new CountedList($list, Membership::of($list, $snapshot)->count($people));
    }

    /**
     * The rules worth storing: one per existing status, the last given,
     * without "Nie", which is the same as none.
     *
     * @param list<ListStatus> $statuses
     *
     * @return list<SubjectRule>
     */
    private static function effectiveRules(ListDraft $draft, array $statuses): array
    {
        $rules = [];
        foreach ($statuses as $status) {
            $subject = RuleSubject::status($status->id);
            $rule = array_find(array_reverse($draft->rules), static fn (SubjectRule $rule): bool => $rule->subject->equals($subject));
            if (null !== $rule && Rule::Never !== $rule->rule) {
                $rules[] = $rule;
            }
        }

        return $rules;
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

        return $members instanceof MembersFailure
            ? null
            : array_map(static fn (ListMember $member): Person => new Person($member->memberRef, $member->statusId, []), $members);
    }
}
