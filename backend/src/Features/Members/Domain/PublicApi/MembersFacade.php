<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;
use Kcms\Features\Members\Domain\Extensions\MemberField;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Features\Members\Domain\Extensions\MemberFieldLink;
use Kcms\Features\Members\Domain\Extensions\MemberFieldProvider;
use Kcms\Features\Members\Domain\Extensions\MemberFieldsRejected;
use Kcms\Features\Members\Domain\Internal\Assembly\MembersAssembly;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MembersRejected;
use Kcms\Features\Members\Domain\Model\MembersRejection;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\StatusChange;

/**
 * Members, their status history, and the membership statuses (PRD 005).
 * Reading needs members.view, changing members.manage.
 */
final class MembersFacade
{
    /**
     * The prefix of the group of an account's own member, followed by the
     * member ID (ADR 036).
     */
    public const string OWN_MEMBER_GROUP = 'members.member:';

    private ?MembersAssembly $assembly = null;

    /**
     * @param list<MemberFieldProvider> $fieldProviders the fields other features keep about members
     * @param null|AccountDirectory     $accounts       the accounts members can be linked to; none without it
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly array $fieldProviders = [],
        private readonly ?AccountDirectory $accounts = null,
    ) {}

    /**
     * The fields other features keep about the member, one group per
     * feature whose fields the caller may see.
     *
     * @return list<FieldGroupView>
     *
     * @throws MembersFailed if the member does not exist
     */
    public function memberFields(string $memberId): array
    {
        $this->security->require(MembersPermission::View);
        $this->details($memberId);

        $groups = [];
        foreach ($this->fieldProviders as $provider) {
            $group = $provider->group($memberId);
            if (null !== $group) {
                $groups[] = self::fieldGroupView($group);
            }
        }

        return $groups;
    }

    /**
     * Saves the values of one group of fields by field key.
     *
     * @param array<string, ?string> $values
     *
     * @throws MembersFailed if the member or the group does not exist, or the feature refuses a value
     */
    public function saveMemberFields(string $memberId, string $groupKey, array $values): FieldGroupView
    {
        $this->security->require(MembersPermission::Manage);
        $this->details($memberId);
        $provider = $this->fieldProvider($groupKey);

        try {
            $provider->save($memberId, $values);
        } catch (MemberFieldsRejected $rejected) {
            throw new MembersFailed(MembersProblem::FieldsRejected, $rejected->getMessage(), $rejected);
        }

        return self::fieldGroupView($provider->group($memberId) ?? throw new MembersFailed(MembersProblem::UnknownFieldGroup, 'No field group has this key.'));
    }

    /**
     * @return list<MemberSummary> ordered by last and first name
     */
    public function members(): array
    {
        $this->security->require(MembersPermission::View);

        return array_map(
            static fn (array $entry): MemberSummary => new MemberSummary($entry[0]->id, $entry[0]->firstName, $entry[0]->lastName, $entry[1], $entry[0]->leftAt, $entry[0]->diedAt),
            $this->assembly()->members()->membersWithCurrentStatus(),
        );
    }

    /**
     * The people of the association for every logged-in user. Those who
     * left or died by today are left out unless the caller may view
     * members.
     *
     * @throws AuthorizationFailed if the caller is not logged in
     */
    #[Unprotected]
    public function directory(): Directory
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $this->security->require(MembersPermission::View);
        }
        $includesFormer = $principal->holds(MembersPermission::View);
        $members = $this->assembly()->members();
        $people = [];
        foreach ($members->membersWithCurrentStatus() as [$member, $statusId]) {
            if ($includesFormer || !$members->isFormer($member)) {
                $people[] = new DirectoryPerson($member->id, $member->firstName, $member->lastName, $statusId, $member->joinedOn, $member->leftAt, $member->diedAt);
            }
        }

        return new Directory($people, array_map(self::statusView(...), $members->statuses()), $includesFormer);
    }

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     * From those days on the member no longer counts as a member.
     *
     * @throws MembersFailed if the member does not exist
     */
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): MemberDetails
    {
        $this->security->require(MembersPermission::Manage);
        self::attempt(fn () => $this->assembly()->members()->saveDates($memberId, $leftAt, $diedAt));

        return $this->details($memberId);
    }

    /**
     * The ID and display name of every member, for other features.
     *
     * @return list<MemberName>
     */
    public function memberNames(): array
    {
        $this->security->require(MembersPermission::View);

        return array_map(
            static fn (array $entry): MemberName => new MemberName($entry[0]->id, self::name($entry[0]), null !== $entry[0]->userRef),
            $this->assembly()->members()->membersWithCurrentStatus(),
        );
    }

    /**
     * The accounts a member can be linked to, each with the member it is
     * linked to. Needs members.manage and whatever the account directory
     * needs.
     *
     * @return list<AccountChoice>
     */
    public function accountChoices(): array
    {
        $this->security->require(MembersPermission::Manage);
        $linked = [];
        foreach ($this->assembly()->members()->membersWithCurrentStatus() as [$member]) {
            if (null !== $member->userRef) {
                $linked[$member->userRef] = $member->id;
            }
        }

        return array_map(
            static fn (DirectoryAccount $account): AccountChoice => new AccountChoice($account->id, $account->displayName, $account->email, $linked[$account->id] ?? null),
            $this->accounts?->accounts() ?? [],
        );
    }

    /**
     * Links the account to the member, or removes the link with null.
     *
     * @throws MembersFailed if the member or the account does not exist, or the account is linked to another member
     */
    public function linkAccount(string $memberId, ?string $accountId): MemberDetails
    {
        $this->security->require(MembersPermission::Manage);
        $known = array_map(static fn (DirectoryAccount $account): string => $account->id, $this->accounts?->accounts() ?? []);
        if (null !== $accountId && !in_array($accountId, $known, true)) {
            throw new MembersFailed(MembersProblem::UnknownAccount, 'No account has this ID.');
        }
        self::attempt(fn () => $this->assembly()->members()->linkAccount($memberId, $accountId));

        return $this->details($memberId);
    }

    /**
     * The member linked to the account, for building the account's
     * principal (ADR 036). It runs before the request has a principal, so
     * it checks no permission; it reveals only the account's own member.
     */
    #[Unprotected]
    public function accountMember(string $userRef): ?AccountMember
    {
        $entry = $this->assembly()->members()->memberOfUser($userRef);

        return null === $entry ? null : new AccountMember($entry[0]->id, self::name($entry[0]), null === $entry[1] ? null : self::statusView($entry[1]));
    }

    /**
     * The profile frame of the member, or of the caller's own member when
     * the ID is null. The own member needs no permission, any other a
     * session, and one who left or died members.view; without it such a
     * member is reported as unknown, so nobody learns that they exist. Its
     * sections check their own permissions.
     *
     * @throws MembersFailed if the member does not exist, or the caller has no own member
     */
    #[Unprotected]
    public function profile(?string $id): MemberProfile
    {
        $principal = $this->security->principal();
        $own = null;
        foreach ($principal->groupReferences as $reference) {
            if (str_starts_with($reference, self::OWN_MEMBER_GROUP)) {
                $own = substr($reference, strlen(self::OWN_MEMBER_GROUP));
            }
        }
        $id ??= $own ?? throw new MembersFailed(MembersProblem::NoOwnMember, 'No member is linked to this account.');
        $isOwn = $id === $own;
        if (!$isOwn && $principal->isAnonymous()) {
            $this->security->require(MembersPermission::View);
        }
        $member = self::attempt(fn (): Member => $this->assembly()->members()->member($id));
        if (!$isOwn && $this->assembly()->members()->isFormer($member) && !$principal->holds(MembersPermission::View)) {
            throw new MembersFailed(MembersProblem::UnknownMember, 'No member has this ID.');
        }
        // ponytail: scans every member and status; add a single-member query if lists grow large.
        $statusId = null;
        foreach ($this->assembly()->members()->membersWithCurrentStatus() as [$entry, $current]) {
            if ($entry->id === $id) {
                $statusId = $current;
            }
        }
        $status = null;
        foreach ($this->assembly()->members()->statuses() as $candidate) {
            if ($candidate->id === $statusId) {
                $status = $candidate->displayName;
            }
        }

        return new MemberProfile($id, self::name($member), $status, $isOwn);
    }

    /**
     * @throws MembersFailed if the member does not exist
     */
    public function member(string $id): MemberDetails
    {
        $this->security->require(MembersPermission::View);

        return $this->details($id);
    }

    /**
     * Creates a member without touching existing ones, so it needs only
     * members.create. The account, if given, is linked to the new member;
     * it must be one the caller has just created, as it is not looked up.
     *
     * @return string the ID of the new member
     *
     * @throws MembersFailed if the account is linked to another member
     */
    public function createMember(string $firstName, string $lastName, ?string $accountId = null): string
    {
        $this->security->require(MembersPermission::Create);

        return self::attempt(function () use ($firstName, $lastName, $accountId): Member {
            $member = $this->assembly()->members()->saveMember(null, $firstName, $lastName);
            if (null !== $accountId) {
                $this->assembly()->members()->linkAccount($member->id, $accountId);
            }

            return $member;
        })->id;
    }

    /**
     * Creates a member when the ID is null, otherwise renames it.
     *
     * @throws MembersFailed if a member to change does not exist
     */
    public function saveMember(?string $id, string $firstName, string $lastName): MemberDetails
    {
        $this->security->require(MembersPermission::Manage);

        return $this->details(self::attempt(fn (): Member => $this->assembly()->members()->saveMember($id, $firstName, $lastName))->id);
    }

    /**
     * @throws MembersFailed if the member does not exist
     */
    public function deleteMember(string $id): void
    {
        $this->security->require(MembersPermission::Manage);
        self::attempt(fn () => $this->assembly()->members()->deleteMember($id));
    }

    /**
     * Records that the member has the status from the day on, replacing a
     * change on the same day.
     *
     * @throws MembersFailed if the member or the status does not exist
     */
    public function addStatusChange(string $memberId, string $statusId, string $since): MemberDetails
    {
        $this->security->require(MembersPermission::ManageStatusChanges);
        self::attempt(fn () => $this->assembly()->members()->addStatusChange($memberId, $statusId, $since));

        return $this->details($memberId);
    }

    /**
     * Corrects the history: changes the status and date of a recorded
     * change. It needs members.statusChanges.manage, which by default only
     * administrators hold.
     *
     * @throws MembersFailed if the member, the status, or the change does not exist, or another change has the date
     */
    public function updateStatusChange(string $memberId, string $changeId, string $statusId, string $since): MemberDetails
    {
        $this->security->require(MembersPermission::ManageStatusChanges);
        self::attempt(fn () => $this->assembly()->members()->updateStatusChange($memberId, $changeId, $statusId, $since));

        return $this->details($memberId);
    }

    /**
     * Corrects the history by removing a change. It needs
     * members.statusChanges.manage, which by default only administrators
     * hold.
     *
     * @throws MembersFailed if the member does not exist
     */
    public function removeStatusChange(string $memberId, string $changeId): MemberDetails
    {
        $this->security->require(MembersPermission::ManageStatusChanges);
        self::attempt(fn () => $this->assembly()->members()->removeStatusChange($memberId, $changeId));

        return $this->details($memberId);
    }

    /**
     * @return list<StatusView> ordered by sort order and display name
     */
    public function statuses(): array
    {
        $this->security->require(MembersPermission::View);

        return array_map(self::statusView(...), $this->assembly()->members()->statuses());
    }

    /**
     * Creates a status at the end of the order when the ID is null,
     * otherwise changes it.
     *
     * @throws MembersFailed if a status to change does not exist
     */
    public function saveStatus(?string $id, string $displayName): StatusView
    {
        $this->security->require(MembersPermission::Manage);

        return self::statusView(self::attempt(fn (): MemberStatus => $this->assembly()->members()->saveStatus($id, $displayName)));
    }

    /**
     * Puts the statuses in the order of the IDs; unknown IDs are ignored.
     *
     * @param list<string> $ids
     *
     * @return list<StatusView> in the new order
     */
    public function reorderStatuses(array $ids): array
    {
        $this->security->require(MembersPermission::Manage);
        $this->assembly()->members()->reorderStatuses($ids);

        return array_map(self::statusView(...), $this->assembly()->members()->statuses());
    }

    /**
     * @throws MembersFailed if the status does not exist or a status change uses it
     */
    public function deleteStatus(string $id): void
    {
        $this->security->require(MembersPermission::Manage);
        self::attempt(fn () => $this->assembly()->members()->deleteStatus($id));
    }

    private function fieldProvider(string $key): MemberFieldProvider
    {
        foreach ($this->fieldProviders as $provider) {
            if ($provider->key() === $key) {
                return $provider;
            }
        }

        throw new MembersFailed(MembersProblem::UnknownFieldGroup, 'No field group has this key.');
    }

    private static function fieldGroupView(MemberFieldGroup $group): FieldGroupView
    {
        return new FieldGroupView(
            $group->key,
            $group->title,
            array_map(
                static fn (MemberField $field): FieldView => new FieldView($field->key, $field->label, $field->type->value, $field->required, $field->maxLength, $field->pattern, $field->hint, $field->value),
                $group->fields,
            ),
            array_map(static fn (MemberFieldLink $link): array => ['label' => $link->label, 'url' => $link->url], $group->links),
        );
    }

    private function details(string $id): MemberDetails
    {
        $members = $this->assembly()->members();
        $member = self::attempt(fn (): Member => $members->member($id));
        $principal = $this->security->principal();

        return new MemberDetails(
            $member->id,
            $member->firstName,
            $member->lastName,
            array_map(static fn (StatusChange $change): StatusChangeView => new StatusChangeView($change->id, $change->statusId, $change->since), $members->statusChanges($id)),
            $member->userRef,
            $principal->holds(MembersPermission::ManageStatusChanges),
            $member->leftAt,
            $member->diedAt,
        );
    }

    /**
     * @template T
     *
     * @param \Closure(): T $operation
     *
     * @return T
     *
     * @throws MembersFailed
     */
    private static function attempt(\Closure $operation): mixed
    {
        try {
            return $operation();
        } catch (MembersRejected $rejected) {
            throw new MembersFailed(match ($rejected->rejection) {
                MembersRejection::UnknownMember => MembersProblem::UnknownMember,
                MembersRejection::UnknownStatus => MembersProblem::UnknownStatus,
                MembersRejection::StatusInUse => MembersProblem::StatusInUse,
                MembersRejection::AccountLinked => MembersProblem::AccountLinked,
                MembersRejection::UnknownStatusChange => MembersProblem::UnknownStatusChange,
                MembersRejection::StatusChangeDateTaken => MembersProblem::StatusChangeDateTaken,
            }, $rejected->getMessage(), $rejected);
        }
    }

    private static function statusView(MemberStatus $status): StatusView
    {
        return new StatusView($status->id, $status->displayName, $status->sortOrder);
    }

    private static function name(Member $member): string
    {
        return $member->firstName.' '.$member->lastName;
    }

    private function assembly(): MembersAssembly
    {
        return $this->assembly ??= new MembersAssembly($this->persistence, $this->clock);
    }
}
