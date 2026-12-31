<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Members\Domain\Extensions\AccountDirectory;
use Kcms\Features\Members\Domain\Extensions\AccountsDenied;
use Kcms\Features\Members\Domain\Extensions\AccountsFailure;
use Kcms\Features\Members\Domain\Extensions\AccountsUnavailable;
use Kcms\Features\Members\Domain\Extensions\AdministratorFailure;
use Kcms\Features\Members\Domain\Extensions\ContactRelations;
use Kcms\Features\Members\Domain\Extensions\ContactRelationsUnavailable;
use Kcms\Features\Members\Domain\Extensions\DirectoryAccount;
use Kcms\Features\Members\Domain\Extensions\FieldValueRejected;
use Kcms\Features\Members\Domain\Extensions\GroupDenied;
use Kcms\Features\Members\Domain\Extensions\GroupFailure;
use Kcms\Features\Members\Domain\Extensions\GroupUnavailable;
use Kcms\Features\Members\Domain\Extensions\MemberDeletionListener;
use Kcms\Features\Members\Domain\Extensions\MemberField;
use Kcms\Features\Members\Domain\Extensions\MemberFieldGroup;
use Kcms\Features\Members\Domain\Extensions\MemberFieldLink;
use Kcms\Features\Members\Domain\Extensions\MemberFieldProvider;
use Kcms\Features\Members\Domain\Extensions\MemberFieldRejection;
use Kcms\Features\Members\Domain\Extensions\NeedsMemberFailure;
use Kcms\Features\Members\Domain\Extensions\SaveFieldsDenied;
use Kcms\Features\Members\Domain\Extensions\SaveFieldsUnavailable;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\Internal\AddStatusChangeFailure as ServiceAddStatusChangeFailure;
use Kcms\Features\Members\Domain\Internal\Assembly\MembersAssembly;
use Kcms\Features\Members\Domain\Internal\BirthDatesFailure as ServiceBirthDatesFailure;
use Kcms\Features\Members\Domain\Internal\ConfirmAddressFailure as ServiceConfirmAddressFailure;
use Kcms\Features\Members\Domain\Internal\ConfirmEmailFailure as ServiceConfirmEmailFailure;
use Kcms\Features\Members\Domain\Internal\ContactsFailure as ServiceContactsFailure;
use Kcms\Features\Members\Domain\Internal\CreateMemberFailure as ServiceCreateMemberFailure;
use Kcms\Features\Members\Domain\Internal\CurrentMembersFailure as ServiceCurrentMembersFailure;
use Kcms\Features\Members\Domain\Internal\DeleteMemberFailure as ServiceDeleteMemberFailure;
use Kcms\Features\Members\Domain\Internal\DeleteStatusFailure as ServiceDeleteStatusFailure;
use Kcms\Features\Members\Domain\Internal\FoundMember;
use Kcms\Features\Members\Domain\Internal\LinkAccountFailure as ServiceLinkAccountFailure;
use Kcms\Features\Members\Domain\Internal\MemberFailure as ServiceMemberFailure;
use Kcms\Features\Members\Domain\Internal\MemberOfUserFailure;
use Kcms\Features\Members\Domain\Internal\MembersByNameFailure;
use Kcms\Features\Members\Domain\Internal\MembersWithCurrentStatusFailure;
use Kcms\Features\Members\Domain\Internal\PhotoFailure as ServicePhotoFailure;
use Kcms\Features\Members\Domain\Internal\ProfileDataFailure as ServiceProfileDataFailure;
use Kcms\Features\Members\Domain\Internal\ProfileTasks;
use Kcms\Features\Members\Domain\Internal\RemovePhotoFailure as ServiceRemovePhotoFailure;
use Kcms\Features\Members\Domain\Internal\RemoveStatusChangeFailure as ServiceRemoveStatusChangeFailure;
use Kcms\Features\Members\Domain\Internal\ReorderStatusesFailure as ServiceReorderStatusesFailure;
use Kcms\Features\Members\Domain\Internal\SaveDatesFailure as ServiceSaveDatesFailure;
use Kcms\Features\Members\Domain\Internal\SaveMemberFailure as ServiceSaveMemberFailure;
use Kcms\Features\Members\Domain\Internal\SavePhotoFailure as ServiceSavePhotoFailure;
use Kcms\Features\Members\Domain\Internal\SaveProfileDataFailure as ServiceSaveProfileDataFailure;
use Kcms\Features\Members\Domain\Internal\SaveStatusFailure as ServiceSaveStatusFailure;
use Kcms\Features\Members\Domain\Internal\SearchMembersFailure as ServiceSearchMembersFailure;
use Kcms\Features\Members\Domain\Internal\StatusChangesBetweenFailure as ServiceStatusChangesBetweenFailure;
use Kcms\Features\Members\Domain\Internal\StatusChangesFailure;
use Kcms\Features\Members\Domain\Internal\StatusesFailure as ServiceStatusesFailure;
use Kcms\Features\Members\Domain\Internal\StatusSelection;
use Kcms\Features\Members\Domain\Internal\UpdateStatusChangeFailure as ServiceUpdateStatusChangeFailure;
use Kcms\Features\Members\Domain\Model\Address;
use Kcms\Features\Members\Domain\Model\Contact;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberOrder;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\PhotoCut;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\ProfileTask;
use Kcms\Features\Members\Domain\Model\ProfileTaskKind;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Psr\Log\LoggerInterface;

/**
 * Members, their status history, and the membership statuses (PRD 005).
 * Reading needs members.view, changing members.all.manage, and copying the
 * contacts of all members members.contacts.sync.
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
     * @param list<MemberFieldProvider>    $fieldProviders          the fields other features keep about members
     * @param null|AccountDirectory        $accounts                the accounts members can be linked to; none without it
     * @param null|string                  $storageDirectory        the feature's directory in persistent storage, with the photos of members below it; without it photos are unavailable
     * @param list<MemberDeletionListener> $deletionListeners       the features that delete their data of a deleted member
     * @param list<StatusDeletionListener> $statusDeletionListeners the features that remove their data of a deleted status, in its transaction
     * @param null|ContactRelations        $contactRelations        how members are related, for address books; no relations without it
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly array $fieldProviders = [],
        private readonly ?AccountDirectory $accounts = null,
        private readonly ?string $storageDirectory = null,
        private readonly array $deletionListeners = [],
        private readonly array $statusDeletionListeners = [],
        private readonly ?ContactRelations $contactRelations = null,
    ) {}

    /**
     * The fields other features keep about the member, one group per
     * feature whose fields the caller may see.
     *
     * @return list<FieldGroupView>|MemberFieldsFailure
     */
    #[\NoDiscard]
    public function memberFields(string $memberId): array|MemberFieldsFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new MemberFieldsDenied($denied->principalIsAnonymous);
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => MemberFieldsRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => MemberFieldsRefused::DatabaseFailed,
            };
        }

        $groups = [];
        foreach ($this->fieldProviders as $provider) {
            $group = $provider->group($memberId);
            if ($group instanceof GroupFailure) {
                $unavailable = match (true) {
                    // The caller does not see the groups it may not read.
                    $group instanceof GroupDenied => false,
                    $group instanceof GroupUnavailable => match ($group) {
                        GroupUnavailable::Failed => true,
                    },
                };
                if ($unavailable) {
                    return MemberFieldsRefused::FieldsUnavailable;
                }

                continue;
            }
            $groups[] = self::fieldGroupView($group);
        }

        return $groups;
    }

    /**
     * Saves the values of one group of fields by field key.
     *
     * @param array<string, ?string> $values
     */
    #[\NoDiscard]
    public function saveMemberFields(string $memberId, string $groupKey, array $values): FieldGroupView|SaveMemberFieldsFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new SaveMemberFieldsDenied($denied->principalIsAnonymous);
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => SaveMemberFieldsRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => SaveMemberFieldsRefused::DatabaseFailed,
            };
        }
        $provider = $this->fieldProvider($groupKey);
        if (null === $provider) {
            return SaveMemberFieldsRefused::UnknownFieldGroup;
        }

        $refused = $provider->save($memberId, $values);
        if (null !== $refused) {
            return match (true) {
                $refused instanceof FieldValueRejected => new FieldValueRefused(self::fieldView($refused->field), match ($refused->reason) {
                    MemberFieldRejection::Malformed => FieldValueRejection::Malformed,
                    MemberFieldRejection::Taken => FieldValueRejection::Taken,
                }),
                $refused instanceof SaveFieldsDenied => new SaveMemberFieldsDenied($refused->principalIsAnonymous),
                $refused instanceof SaveFieldsUnavailable => match ($refused) {
                    SaveFieldsUnavailable::Failed => SaveMemberFieldsRefused::FieldsUnavailable,
                },
            };
        }
        $group = $provider->group($memberId);
        if ($group instanceof GroupFailure) {
            return match (true) {
                // Saved, but the caller may not read the group back.
                $group instanceof GroupDenied => SaveMemberFieldsRefused::UnknownFieldGroup,
                $group instanceof GroupUnavailable => match ($group) {
                    GroupUnavailable::Failed => SaveMemberFieldsRefused::FieldsUnavailable,
                },
            };
        }

        return self::fieldGroupView($group);
    }

    /**
     * @return list<MemberSummary>|MembersFailure ordered by last and first name
     */
    #[\NoDiscard]
    public function members(): array|MembersFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new MembersDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members()->membersWithCurrentStatus();
        if ($members instanceof MembersWithCurrentStatusFailure) {
            return MembersUnavailable::DatabaseFailed;
        }

        return array_map(
            static fn (array $entry): MemberSummary => new MemberSummary($entry[0]->id, $entry[0]->firstName, $entry[0]->lastName, $entry[1], $entry[0]->leftAt, $entry[0]->diedAt),
            $members,
        );
    }

    /**
     * The members who count as members today, with what a mail to them
     * needs (PRD 010). Those who left or died by today are left out.
     *
     * @return CurrentMembersFailure|list<CurrentMember> ordered by last and first name
     */
    #[\NoDiscard]
    public function currentMembers(): array|CurrentMembersFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new CurrentMembersDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members()->currentMembers();
        if ($members instanceof ServiceCurrentMembersFailure) {
            return CurrentMembersUnavailable::DatabaseFailed;
        }

        return array_map(
            static fn (array $entry): CurrentMember => new CurrentMember($entry[0]->id, self::name($entry[0]), $entry[1], $entry[2], $entry[0]->userRef),
            $members,
        );
    }

    /**
     * The contact data of the members who count as members today, for the
     * address book on the caller's devices. Those who left or died by
     * today are left out for everyone, also for who may view members.
     *
     * It needs members.contacts.sync but does not call require(): devices
     * whose account lost the permission keep asking, so a denied call is
     * a normal answer and must not log a warning each time.
     *
     * A relation names another contact by first and last name, so
     * relations to members who are no contacts are left out.
     *
     * @return ContactsFailure|list<ContactView> ordered by last and first name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function contacts(): array|ContactsFailure
    {
        $principal = $this->security->principal();
        if (!$principal->holds(MembersPermission::SyncContacts)) {
            return new ContactsDenied($principal->isAnonymous());
        }
        $contacts = $this->assembly()->members()->contacts();
        if ($contacts instanceof ServiceContactsFailure) {
            return ContactsUnavailable::DatabaseFailed;
        }
        $relations = $this->contactRelations?->relations() ?? [];
        if ($relations instanceof ContactRelationsUnavailable) {
            return ContactsUnavailable::RelationsUnavailable;
        }
        $names = [];
        foreach ($contacts as $contact) {
            $names[$contact->id] = implode(' ', array_filter([$contact->firstName, $contact->lastName], static fn (string $part): bool => '' !== $part));
        }
        $related = [];
        foreach ($relations as $relation) {
            if (isset($names[$relation->memberId], $names[$relation->relatedId])) {
                $related[$relation->memberId][] = new RelatedNameView($relation->label, $names[$relation->relatedId]);
            }
        }

        $views = [];
        foreach ($contacts as $contact) {
            $photo = null;
            // One read per photo, which is fine for the size of an association.
            if ($contact->hasPhoto && null !== $this->storageDirectory) {
                $photo = $this->assembly()->photos()->photo($contact->id, PhotoCut::Square);
                if (ServicePhotoFailure::NoPhoto === $photo) {
                    $photo = null;
                } elseif ($photo instanceof ServicePhotoFailure) {
                    // A partial answer would delete photos on the devices.
                    return ContactsUnavailable::DatabaseFailed;
                }
            }
            $views[] = new ContactView(
                $contact->id,
                $contact->firstName,
                $contact->lastName,
                $contact->email,
                $contact->mobile,
                $contact->phone,
                $contact->nickname,
                $contact->status,
                array_map(self::addressView(...), $contact->addresses),
                null === $photo ? null : new PhotoView($photo->mediaType, base64_encode($photo->bytes)),
                $related[$contact->id] ?? [],
            );
        }

        return $views;
    }

    /**
     * The people of the association for every logged-in user. Those who
     * left or died by today are left out unless the caller may view
     * members.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function directory(): Directory|DirectoryFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new DirectoryDenied($denied->principalIsAnonymous);
            }
        }
        $includesFormer = $principal->holds(MembersPermission::View);
        $members = $this->assembly()->members();
        $current = $members->membersWithCurrentStatus();
        $statuses = $members->statuses();
        $birthDates = $members->birthDates();
        if ($current instanceof MembersWithCurrentStatusFailure || $statuses instanceof ServiceStatusesFailure || $birthDates instanceof ServiceBirthDatesFailure) {
            return DirectoryUnavailable::DatabaseFailed;
        }
        $people = [];
        foreach ($current as [$member, $statusId]) {
            $isFormer = $members->isFormer($member);
            if ($includesFormer || !$isFormer) {
                $birthDate = $birthDates[$member->id] ?? null;
                // Like birthDates(), no birthday for those who left or died.
                $birthday = null === $birthDate || $isFormer ? null : $members->upcomingBirthday($birthDate);
                $people[] = new DirectoryPerson($member->id, $member->firstName, $member->lastName, $statusId, $member->joinedOn, $member->leftAt, $member->diedAt, $member->nickname, $member->hasPhoto, $birthday);
            }
        }

        return new Directory($people, array_map(self::statusView(...), $statuses), $includesFormer);
    }

    /**
     * Searches the people of the association by name and nickname
     * (PRD 011), for every logged-in user, like the directory: those who
     * left or died by today are found only if the caller may view
     * members. Both the member list and the global search use it.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function search(MemberQuery $query): MemberPage|SearchMembersFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new SearchMembersDenied($denied->principalIsAnonymous);
            }
        }
        $found = $this->assembly()->search()->search(
            $query->words,
            $query->phrases,
            $query->excluded,
            new StatusSelection($query->statuses->names, $query->statuses->none, $query->statuses->negated),
            match ($query->sort) {
                MemberSortField::Relevance => MemberOrder::Relevance,
                MemberSortField::Name => $query->descending ? MemberOrder::NameDescending : MemberOrder::Name,
                MemberSortField::Status => $query->descending ? MemberOrder::StatusDescending : MemberOrder::Status,
            },
            max(0, $query->offset),
            max(0, min($query->limit, MemberQuery::MAX_RESULTS)),
            $principal->holds(MembersPermission::View),
        );
        if ($found instanceof ServiceSearchMembersFailure) {
            return SearchMembersUnavailable::DatabaseFailed;
        }

        return new MemberPage(
            array_map(
                static fn (FoundMember $hit): MemberHit => new MemberHit($hit->member->id, $hit->member->firstName, $hit->member->lastName, $hit->member->nickname, $hit->statusId, $hit->member->leftAt, $hit->member->diedAt, $hit->score, $hit->highlights, $hit->nicknameHighlights),
                $found->members,
            ),
            $found->total,
        );
    }

    /**
     * The status changes of all members from from to before to, each
     * YYYY-MM-DD, oldest first, for every logged-in user, such as for a
     * timeline of the association. Like the directory, changes of those
     * who left or died by today are left out unless the caller may view
     * members.
     *
     * @return list<MemberStatusChange>|StatusChangesBetweenFailure
     */
    #[Unprotected]
    #[\NoDiscard]
    public function statusChangesBetween(string $from, string $to): array|StatusChangesBetweenFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new StatusChangesBetweenDenied($denied->principalIsAnonymous);
            }
        }
        $includesFormer = $principal->holds(MembersPermission::View);
        $members = $this->assembly()->members();
        $current = $members->membersWithCurrentStatus();
        $statuses = $members->statuses();
        $changes = $members->statusChangesBetween($from, $to);
        if ($current instanceof MembersWithCurrentStatusFailure || $statuses instanceof ServiceStatusesFailure || $changes instanceof ServiceStatusChangesBetweenFailure) {
            return StatusChangesBetweenUnavailable::DatabaseFailed;
        }
        $names = [];
        foreach ($current as [$member]) {
            if ($includesFormer || !$members->isFormer($member)) {
                $names[$member->id] = self::name($member);
            }
        }
        $statusNames = [];
        $statusRanks = [];
        foreach ($statuses as $rank => $status) {
            $statusNames[$status->id] = $status->displayName;
            $statusRanks[$status->id] = $rank;
        }
        $entries = [];
        foreach ($changes as [$memberId, $change]) {
            if (isset($names[$memberId], $statusNames[$change->statusId])) {
                $entries[] = new MemberStatusChange($memberId, $names[$memberId], $statusNames[$change->statusId], $statusRanks[$change->statusId], $change->since);
            }
        }

        return $entries;
    }

    /**
     * The day of birth of every member who has one, for every logged-in
     * user, who can read it on the profile too. Those who left or died by
     * today are left out.
     *
     * @return BirthDatesFailure|list<MemberBirthDate> ordered by last and first name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new BirthDatesDenied($denied->principalIsAnonymous);
            }
        }
        $members = $this->assembly()->members();
        $current = $members->membersWithCurrentStatus();
        $dates = $members->birthDates();
        if ($current instanceof MembersWithCurrentStatusFailure || $dates instanceof ServiceBirthDatesFailure) {
            return BirthDatesUnavailable::DatabaseFailed;
        }
        $entries = [];
        foreach ($current as [$member]) {
            if (isset($dates[$member->id]) && !$members->isFormer($member)) {
                $entries[] = new MemberBirthDate($member->id, self::name($member), $dates[$member->id]);
            }
        }

        return $entries;
    }

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     * From those days on the member no longer counts as a member.
     */
    #[\NoDiscard]
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): MemberDetails|SaveDatesFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new SaveDatesDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->saveDates($memberId, $leftAt, $diedAt);
        if (null !== $refused) {
            return match ($refused) {
                ServiceSaveDatesFailure::UnknownMember => SaveDatesRefused::UnknownMember,
                ServiceSaveDatesFailure::DatabaseFailed => SaveDatesRefused::DatabaseFailed,
            };
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => SaveDatesRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => SaveDatesRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * The ID and display name of every member, for other features; those
     * who left or died by today only with includeFormer.
     *
     * @return list<MemberName>|MemberNamesFailure
     */
    #[\NoDiscard]
    public function memberNames(bool $includeFormer = true): array|MemberNamesFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new MemberNamesDenied($denied->principalIsAnonymous);
        }
        $service = $this->assembly()->members();
        $members = $service->membersByName();
        if ($members instanceof MembersByNameFailure) {
            return MemberNamesUnavailable::DatabaseFailed;
        }
        $names = [];
        foreach ($members as $member) {
            $isFormer = $service->isFormer($member);
            if ($includeFormer || !$isFormer) {
                $names[] = new MemberName($member->id, self::name($member), null !== $member->userRef, $isFormer);
            }
        }

        return $names;
    }

    /**
     * The accounts a member can be linked to, each with the member it is
     * linked to. Needs members.all.manage and whatever the account directory
     * needs.
     *
     * @return AccountChoicesFailure|list<AccountChoice>
     */
    #[\NoDiscard]
    public function accountChoices(): AccountChoicesFailure|array
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new AccountChoicesDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members()->membersWithCurrentStatus();
        if ($members instanceof MembersWithCurrentStatusFailure) {
            return AccountChoicesUnavailable::DatabaseFailed;
        }
        $linked = [];
        foreach ($members as [$member]) {
            if (null !== $member->userRef) {
                $linked[$member->userRef] = $member->id;
            }
        }
        $accounts = $this->accounts?->accounts() ?? [];
        if ($accounts instanceof AccountsFailure) {
            return match (true) {
                $accounts instanceof AccountsDenied => new AccountChoicesDenied($accounts->principalIsAnonymous),
                $accounts instanceof AccountsUnavailable => AccountChoicesUnavailable::AccountsUnavailable,
            };
        }

        return array_map(
            static fn (DirectoryAccount $account): AccountChoice => new AccountChoice($account->id, $account->displayName, $account->email, $linked[$account->id] ?? null),
            $accounts,
        );
    }

    /**
     * Links the account to the member, or removes the link with null. The
     * account linked so far keeps the member unless it may use the CMS
     * without one (PRD 005).
     */
    #[\NoDiscard]
    public function linkAccount(string $memberId, ?string $accountId): LinkAccountFailure|MemberDetails
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new LinkAccountDenied($denied->principalIsAnonymous);
        }
        $accounts = $this->accounts?->accounts() ?? [];
        if ($accounts instanceof AccountsFailure) {
            return match (true) {
                $accounts instanceof AccountsDenied => new LinkAccountDenied($accounts->principalIsAnonymous),
                $accounts instanceof AccountsUnavailable => LinkAccountRefused::AccountsUnavailable,
            };
        }
        $known = array_map(static fn (DirectoryAccount $account): string => $account->id, $accounts);
        if (null !== $accountId && !in_array($accountId, $known, true)) {
            return LinkAccountRefused::UnknownAccount;
        }
        $current = $this->assembly()->members()->member($memberId);
        if (!$current instanceof ServiceMemberFailure && $current->userRef !== $accountId) {
            $released = $this->mayRelease($current->userRef);
            if ($released instanceof NeedsMemberFailure) {
                return LinkAccountRefused::AccountsUnavailable;
            }
            if (!$released) {
                return LinkAccountRefused::AccountNeedsMember;
            }
        }
        $refused = $this->assembly()->members()->linkAccount($memberId, $accountId);
        if (null !== $refused) {
            return match ($refused) {
                ServiceLinkAccountFailure::UnknownMember => LinkAccountRefused::UnknownMember,
                ServiceLinkAccountFailure::AccountLinked => LinkAccountRefused::AccountLinked,
                ServiceLinkAccountFailure::DatabaseFailed => LinkAccountRefused::DatabaseFailed,
            };
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => LinkAccountRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => LinkAccountRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * The member linked to the account, for building the account's
     * principal (ADR 036). It runs before the request has a principal, so
     * it checks no permission; it reveals only the account's own member.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function accountMember(string $userRef): AccountMember|AccountMemberFailure
    {
        $entry = $this->assembly()->members()->memberOfUser($userRef);
        if ($entry instanceof MemberOfUserFailure) {
            return match ($entry) {
                MemberOfUserFailure::NotLinked => AccountMemberFailure::NotLinked,
                MemberOfUserFailure::DatabaseFailed => AccountMemberFailure::DatabaseFailed,
            };
        }

        return new AccountMember($entry[0]->id, self::name($entry[0]), null === $entry[1] ? null : self::statusView($entry[1]));
    }

    /**
     * The profile frame of the member, or of the caller's own member when
     * the ID is null. The own member needs no permission, any other a
     * session, and one who left or died members.view; without it such a
     * member is reported as unknown, so nobody learns that they exist
     * (ADR 039). Its sections check their own permissions.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function profile(?string $id): MemberProfile|ProfileFailure
    {
        $principal = $this->security->principal();
        $own = $this->ownMemberId();
        $id ??= $own;
        if (null === $id) {
            return ProfileRefused::NoOwnMember;
        }
        $isOwn = $id === $own;
        if (!$isOwn && $principal->isAnonymous()) {
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new ProfileDenied($denied->principalIsAnonymous);
            }
        }
        $members = $this->assembly()->members();
        $member = $members->member($id);
        if ($member instanceof ServiceMemberFailure) {
            return match ($member) {
                ServiceMemberFailure::UnknownMember => ProfileRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => ProfileRefused::DatabaseFailed,
            };
        }
        if (!$isOwn && $members->isFormer($member) && !$principal->holds(MembersPermission::View)) {
            return ProfileRefused::UnknownMember;
        }
        $statuses = $members->statuses();
        $data = $members->profileData($id);
        $changes = $members->statusChanges($id);
        if ($statuses instanceof ServiceStatusesFailure || $data instanceof ServiceProfileDataFailure || $changes instanceof StatusChangesFailure) {
            return ProfileRefused::DatabaseFailed;
        }
        $isAdministrator = null === $member->userRef || null === $this->accounts ? false : $this->accounts->isAdministrator($member->userRef);
        if ($isAdministrator instanceof AdministratorFailure) {
            return ProfileRefused::DatabaseFailed;
        }
        $statusId = $members->statusToday($changes);
        $status = null;
        $names = [];
        foreach ($statuses as $candidate) {
            $names[$candidate->id] = $candidate->displayName;
            if ($candidate->id === $statusId) {
                $status = $candidate->displayName;
            }
        }

        return new MemberProfile(
            $id,
            self::name($member),
            $status,
            $isOwn,
            $data->nickname,
            $data->birthDate,
            $data->birthPlace,
            $data->vita,
            $data->email,
            $data->mobile,
            $data->phone,
            array_map(self::addressView(...), $data->addresses),
            array_map(static fn (StatusChange $change): StatusHistoryEntry => new StatusHistoryEntry($names[$change->statusId] ?? '', $change->since), $changes),
            null !== $data->photoType,
            $principal->holds($isOwn ? MembersPermission::OwnManage : MembersPermission::AllManage),
            $isAdministrator,
        );
    }

    /**
     * Saves the profile data of a member: Spitzname, birth, Vita, contact
     * data, and up to four addresses. The own member needs
     * members.own.manage, any other members.all.manage.
     *
     * @param list<AddressView> $addresses
     */
    #[\NoDiscard]
    public function saveProfile(
        string $memberId,
        ?string $nickname,
        ?string $birthDate,
        ?string $birthPlace,
        ?string $vita,
        ?string $email,
        ?string $mobile,
        ?string $phone,
        array $addresses,
    ): MemberProfile|SaveProfileFailure {
        $denied = $this->security->require($this->ownOrAny($memberId));
        if (null !== $denied) {
            return new SaveProfileDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->saveProfileData($memberId, new ProfileData(
            $nickname,
            $birthDate,
            $birthPlace,
            $vita,
            $email,
            $mobile,
            $phone,
            array_map(
                static fn (AddressView $address): Address => new Address($address->label, $address->supplement, $address->street, $address->houseNumber, $address->postcode, $address->city, $address->region, $address->country, $address->latitude, $address->longitude),
                $addresses,
            ),
        ));
        if (null !== $refused) {
            return match ($refused) {
                ServiceSaveProfileDataFailure::UnknownMember => SaveProfileRefused::UnknownMember,
                ServiceSaveProfileDataFailure::InvalidEmail => SaveProfileRefused::InvalidEmail,
                ServiceSaveProfileDataFailure::InvalidPhone => SaveProfileRefused::InvalidPhone,
                ServiceSaveProfileDataFailure::InvalidBirthDate => SaveProfileRefused::InvalidBirthDate,
                ServiceSaveProfileDataFailure::TooManyAddresses => SaveProfileRefused::TooManyAddresses,
                ServiceSaveProfileDataFailure::InvalidAddress => SaveProfileRefused::InvalidAddress,
                ServiceSaveProfileDataFailure::TooLong => SaveProfileRefused::TooLong,
                ServiceSaveProfileDataFailure::DatabaseFailed => SaveProfileRefused::DatabaseFailed,
            };
        }
        $profile = $this->profile($memberId);
        if ($profile instanceof ProfileFailure) {
            return match (true) {
                $profile instanceof ProfileDenied => new SaveProfileDenied($profile->principalIsAnonymous),
                ProfileRefused::DatabaseFailed === $profile => SaveProfileRefused::DatabaseFailed,
                default => SaveProfileRefused::UnknownMember,
            };
        }

        return $profile;
    }

    /**
     * The open tasks of the caller's own profile data (PRD 005): what it
     * lacks, and the e-mail address and addresses to confirm a year after
     * they were last confirmed or changed. It reveals only the caller's
     * own member and lists tasks only to those who may change it
     * (members.own.manage); for others, and without an own member, the
     * list is empty.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function tasks(): MemberTasks|TasksFailure
    {
        $principal = $this->security->principal();
        if ($principal->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::OwnManage);
            if (null !== $denied) {
                return new TasksDenied($denied->principalIsAnonymous);
            }
        }
        $own = $this->ownMemberId();
        if (null === $own || !$principal->holds(MembersPermission::OwnManage)) {
            return new MemberTasks($own, []);
        }
        $data = $this->assembly()->members()->profileData($own);
        if ($data instanceof ServiceProfileDataFailure) {
            return TasksUnavailable::DatabaseFailed;
        }

        return new MemberTasks($own, array_map(
            static fn (ProfileTask $task): MemberTask => new MemberTask(
                match ($task->kind) {
                    ProfileTaskKind::AddressMissing => MemberTaskKind::AddressMissing,
                    ProfileTaskKind::PhotoMissing => MemberTaskKind::PhotoMissing,
                    ProfileTaskKind::ContactMissing => MemberTaskKind::ContactMissing,
                    ProfileTaskKind::ConfirmAddress => MemberTaskKind::ConfirmAddress,
                    ProfileTaskKind::ConfirmEmail => MemberTaskKind::ConfirmEmail,
                },
                $task->addressIndex,
                $task->addressLabel,
                $task->addressText,
                $task->email,
            ),
            ProfileTasks::due($data, $this->clock->now()->format('Y-m-d')),
        ));
    }

    /**
     * Records that the member's address at the index, counted from 0, is
     * still right, as of today; nothing happens without an address there.
     * The own member needs members.own.manage, any other
     * members.all.manage, as for changing it.
     */
    #[\NoDiscard]
    public function confirmAddress(string $memberId, int $index): ?ConfirmAddressFailure
    {
        $denied = $this->security->require($this->ownOrAny($memberId));
        if (null !== $denied) {
            return new ConfirmAddressDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->members()->confirmAddress($memberId, $index)) {
            null => null,
            ServiceConfirmAddressFailure::UnknownMember => ConfirmAddressRefused::UnknownMember,
            ServiceConfirmAddressFailure::DatabaseFailed => ConfirmAddressRefused::DatabaseFailed,
        };
    }

    /**
     * Records that the member's e-mail address is still right, as of
     * today; nothing happens without one. The own member needs
     * members.own.manage, any other members.all.manage, as for changing it.
     */
    #[\NoDiscard]
    public function confirmEmail(string $memberId): ?ConfirmEmailFailure
    {
        $denied = $this->security->require($this->ownOrAny($memberId));
        if (null !== $denied) {
            return new ConfirmEmailDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->members()->confirmEmail($memberId)) {
            null => null,
            ServiceConfirmEmailFailure::UnknownMember => ConfirmEmailRefused::UnknownMember,
            ServiceConfirmEmailFailure::DatabaseFailed => ConfirmEmailRefused::DatabaseFailed,
        };
    }

    /**
     * The member's photo in the variant asked for, for whoever may see the
     * member's profile. A photo stored before members cut a square stands
     * in for its square.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function photo(string $memberId, PhotoVariant $variant): PhotoFailure|PhotoView
    {
        $profile = $this->profile($memberId);
        if ($profile instanceof ProfileFailure) {
            return match (true) {
                $profile instanceof ProfileDenied => new PhotoDenied($profile->principalIsAnonymous),
                ProfileRefused::DatabaseFailed === $profile => PhotoRefused::Unavailable,
                default => PhotoRefused::UnknownMember,
            };
        }
        if (null === $this->storageDirectory) {
            return PhotoRefused::Unavailable;
        }
        $cut = match ($variant) {
            PhotoVariant::Original => PhotoCut::Original,
            PhotoVariant::Square => PhotoCut::Square,
        };
        $photo = $this->assembly()->photos()->photo($memberId, $cut);
        if ($photo instanceof ServicePhotoFailure) {
            return match ($photo) {
                ServicePhotoFailure::UnknownMember => PhotoRefused::UnknownMember,
                ServicePhotoFailure::NoPhoto => PhotoRefused::NoPhoto,
                ServicePhotoFailure::DatabaseFailed, ServicePhotoFailure::StorageFailed => PhotoRefused::Unavailable,
            };
        }

        return new PhotoView($photo->mediaType, base64_encode($photo->bytes));
    }

    /**
     * Replaces the member's photo with a JPEG, PNG, or WebP image given in
     * base64 and a square image cut from it. The own member needs
     * members.own.manage, any other members.all.manage.
     */
    #[\NoDiscard]
    public function savePhoto(string $memberId, string $base64, string $squareBase64): ?SavePhotoFailure
    {
        $denied = $this->security->require($this->ownOrAny($memberId));
        if (null !== $denied) {
            return new SavePhotoDenied($denied->principalIsAnonymous);
        }
        if (null === $this->storageDirectory) {
            return SavePhotoRefused::Unavailable;
        }
        $bytes = base64_decode($base64, true);
        $square = base64_decode($squareBase64, true);
        if (false === $bytes || false === $square) {
            return SavePhotoRefused::UnsupportedImage;
        }
        $refused = $this->assembly()->photos()->savePhoto($memberId, $bytes, $square);

        return null === $refused ? null : match ($refused) {
            ServiceSavePhotoFailure::UnknownMember => SavePhotoRefused::UnknownMember,
            ServiceSavePhotoFailure::UnsupportedImage => SavePhotoRefused::UnsupportedImage,
            ServiceSavePhotoFailure::TooLarge => SavePhotoRefused::TooLarge,
            ServiceSavePhotoFailure::DatabaseFailed, ServiceSavePhotoFailure::StorageFailed => SavePhotoRefused::Unavailable,
        };
    }

    /**
     * Removes the member's photo. The own member needs members.own.manage,
     * any other members.all.manage.
     */
    #[\NoDiscard]
    public function removePhoto(string $memberId): ?RemovePhotoFailure
    {
        $denied = $this->security->require($this->ownOrAny($memberId));
        if (null !== $denied) {
            return new RemovePhotoDenied($denied->principalIsAnonymous);
        }
        if (null === $this->storageDirectory) {
            return RemovePhotoRefused::Unavailable;
        }
        $refused = $this->assembly()->photos()->removePhoto($memberId);

        return null === $refused ? null : match ($refused) {
            ServiceRemovePhotoFailure::UnknownMember => RemovePhotoRefused::UnknownMember,
            ServiceRemovePhotoFailure::DatabaseFailed, ServiceRemovePhotoFailure::StorageFailed => RemovePhotoRefused::Unavailable,
        };
    }

    #[\NoDiscard]
    public function member(string $id): MemberDetails|MemberFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new MemberDenied($denied->principalIsAnonymous);
        }
        $details = $this->details($id);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => MemberRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => MemberRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * Creates a member without touching existing ones, so it needs only
     * members.create. The account, if given, is linked to the new member;
     * it must be one the caller has just created, as it is not looked up.
     *
     * @param string $since the day the first status takes effect, YYYY-MM-DD
     *
     * @return CreateMemberFailure|string the ID of the new member
     */
    #[\NoDiscard]
    public function createMember(string $firstName, string $lastName, string $statusId, string $since, ?string $accountId = null): CreateMemberFailure|string
    {
        $denied = $this->security->require(MembersPermission::Create);
        if (null !== $denied) {
            return new CreateMemberDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members();
        $member = $members->createMember($firstName, $lastName, $statusId, $since);
        if ($member instanceof ServiceCreateMemberFailure) {
            return match ($member) {
                ServiceCreateMemberFailure::UnknownStatus => CreateMemberRefused::UnknownStatus,
                ServiceCreateMemberFailure::RandomnessFailed => CreateMemberRefused::RandomnessFailed,
                ServiceCreateMemberFailure::DatabaseFailed => CreateMemberRefused::DatabaseFailed,
            };
        }
        if (null !== $accountId) {
            $refused = $members->linkAccount($member->id, $accountId);
            if (null !== $refused) {
                return match ($refused) {
                    ServiceLinkAccountFailure::UnknownMember => CreateMemberRefused::UnknownMember,
                    ServiceLinkAccountFailure::AccountLinked => CreateMemberRefused::AccountLinked,
                    ServiceLinkAccountFailure::DatabaseFailed => CreateMemberRefused::DatabaseFailed,
                };
            }
        }

        return $member->id;
    }

    /**
     * Creates a member when the ID is null, otherwise renames it. A new
     * member needs its first status and the day it takes effect
     * (YYYY-MM-DD); a rename ignores them.
     */
    #[\NoDiscard]
    public function saveMember(?string $id, string $firstName, string $lastName, ?string $statusId = null, ?string $since = null): MemberDetails|SaveMemberFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new SaveMemberDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members();
        if (null !== $id) {
            $member = $members->renameMember($id, $firstName, $lastName);
            if ($member instanceof ServiceSaveMemberFailure) {
                return match ($member) {
                    ServiceSaveMemberFailure::UnknownMember => SaveMemberRefused::UnknownMember,
                    ServiceSaveMemberFailure::DatabaseFailed => SaveMemberRefused::DatabaseFailed,
                };
            }
        } elseif (null === $statusId || null === $since) {
            return SaveMemberRefused::StatusRequired;
        } else {
            $member = $members->createMember($firstName, $lastName, $statusId, $since);
            if ($member instanceof ServiceCreateMemberFailure) {
                return match ($member) {
                    ServiceCreateMemberFailure::UnknownStatus => SaveMemberRefused::UnknownStatus,
                    ServiceCreateMemberFailure::RandomnessFailed => SaveMemberRefused::RandomnessFailed,
                    ServiceCreateMemberFailure::DatabaseFailed => SaveMemberRefused::DatabaseFailed,
                };
            }
        }
        $details = $this->details($member->id);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => SaveMemberRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => SaveMemberRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * Deletes the member with their photo, then tells the deletion
     * listeners. Failures after the member is deleted are logged only. A
     * member whose account may not use the CMS without one stays (PRD 005).
     */
    #[\NoDiscard]
    public function deleteMember(string $id): ?DeleteMemberFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new DeleteMemberDenied($denied->principalIsAnonymous);
        }
        $member = $this->assembly()->members()->member($id);
        if (!$member instanceof ServiceMemberFailure) {
            $released = $this->mayRelease($member->userRef);
            if ($released instanceof NeedsMemberFailure) {
                return DeleteMemberRefused::DatabaseFailed;
            }
            if (!$released) {
                return DeleteMemberRefused::AccountNeedsMember;
            }
        }
        $refused = $this->assembly()->members()->deleteMember($id);
        if (null !== $refused) {
            return match ($refused) {
                ServiceDeleteMemberFailure::UnknownMember => DeleteMemberRefused::UnknownMember,
                ServiceDeleteMemberFailure::DatabaseFailed => DeleteMemberRefused::DatabaseFailed,
            };
        }
        if (null !== $this->storageDirectory && null !== $this->assembly()->photos()->forgetPhoto($id)) {
            // The member stays deleted: the file names a member nobody sees.
            $this->logger->error('Photo of a deleted member not removed', ['member' => $id]);
        }
        foreach ($this->deletionListeners as $listener) {
            $failure = $listener->memberDeleted($id);
            if (null !== $failure) {
                // The member stays deleted: what is left names a member nobody sees.
                $this->logger->error('Data of a deleted member not removed', ['failure' => $failure, 'member' => $id]);
            }
        }

        return null;
    }

    /**
     * Records that the member has the status from the day on, replacing a
     * change on the same day.
     */
    #[\NoDiscard]
    public function addStatusChange(string $memberId, string $statusId, string $since): AddStatusChangeFailure|MemberDetails
    {
        $denied = $this->security->require(MembersPermission::ManageStatusChanges);
        if (null !== $denied) {
            return new AddStatusChangeDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->addStatusChange($memberId, $statusId, $since);
        if (null !== $refused) {
            return match ($refused) {
                ServiceAddStatusChangeFailure::UnknownMember => AddStatusChangeRefused::UnknownMember,
                ServiceAddStatusChangeFailure::UnknownStatus => AddStatusChangeRefused::UnknownStatus,
                ServiceAddStatusChangeFailure::RandomnessFailed => AddStatusChangeRefused::RandomnessFailed,
                ServiceAddStatusChangeFailure::DatabaseFailed => AddStatusChangeRefused::DatabaseFailed,
            };
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => AddStatusChangeRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => AddStatusChangeRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * Corrects the history: changes the status and date of a recorded
     * change. It needs members.statusChanges.manage, which by default only
     * administrators hold.
     */
    #[\NoDiscard]
    public function updateStatusChange(string $memberId, string $changeId, string $statusId, string $since): MemberDetails|UpdateStatusChangeFailure
    {
        $denied = $this->security->require(MembersPermission::ManageStatusChanges);
        if (null !== $denied) {
            return new UpdateStatusChangeDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->updateStatusChange($memberId, $changeId, $statusId, $since);
        if (null !== $refused) {
            return match ($refused) {
                ServiceUpdateStatusChangeFailure::UnknownMember => UpdateStatusChangeRefused::UnknownMember,
                ServiceUpdateStatusChangeFailure::UnknownStatus => UpdateStatusChangeRefused::UnknownStatus,
                ServiceUpdateStatusChangeFailure::StatusChangeDateTaken => UpdateStatusChangeRefused::StatusChangeDateTaken,
                ServiceUpdateStatusChangeFailure::UnknownStatusChange => UpdateStatusChangeRefused::UnknownStatusChange,
                ServiceUpdateStatusChangeFailure::DatabaseFailed => UpdateStatusChangeRefused::DatabaseFailed,
            };
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => UpdateStatusChangeRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => UpdateStatusChangeRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * Corrects the history by removing a change. It needs
     * members.statusChanges.manage, which by default only administrators
     * hold.
     */
    #[\NoDiscard]
    public function removeStatusChange(string $memberId, string $changeId): MemberDetails|RemoveStatusChangeFailure
    {
        $denied = $this->security->require(MembersPermission::ManageStatusChanges);
        if (null !== $denied) {
            return new RemoveStatusChangeDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->removeStatusChange($memberId, $changeId);
        if (null !== $refused) {
            return match ($refused) {
                ServiceRemoveStatusChangeFailure::UnknownMember => RemoveStatusChangeRefused::UnknownMember,
                ServiceRemoveStatusChangeFailure::LastStatusChange => RemoveStatusChangeRefused::LastStatusChange,
                ServiceRemoveStatusChangeFailure::DatabaseFailed => RemoveStatusChangeRefused::DatabaseFailed,
            };
        }
        $details = $this->details($memberId);
        if ($details instanceof ServiceMemberFailure) {
            return match ($details) {
                ServiceMemberFailure::UnknownMember => RemoveStatusChangeRefused::UnknownMember,
                ServiceMemberFailure::DatabaseFailed => RemoveStatusChangeRefused::DatabaseFailed,
            };
        }

        return $details;
    }

    /**
     * @return list<StatusView>|StatusesFailure ordered by sort order and display name
     */
    #[\NoDiscard]
    public function statuses(): array|StatusesFailure
    {
        $denied = $this->security->require(MembersPermission::View);
        if (null !== $denied) {
            return new StatusesDenied($denied->principalIsAnonymous);
        }
        $statuses = $this->assembly()->members()->statuses();

        return $statuses instanceof ServiceStatusesFailure ? StatusesUnavailable::DatabaseFailed : array_map(self::statusView(...), $statuses);
    }

    /**
     * The statuses as groups that other features grant access to
     * (ADR 036). Every logged-in user may read them, as in the directory.
     *
     * @return list<StatusView>|StatusGroupsFailure ordered by sort order and display name
     */
    #[Unprotected]
    #[\NoDiscard]
    public function statusGroups(): array|StatusGroupsFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            // Answers 401, so the app asks the visitor to log in.
            $denied = $this->security->require(MembersPermission::View);
            if (null !== $denied) {
                return new StatusGroupsDenied($denied->principalIsAnonymous);
            }
        }
        $statuses = $this->assembly()->members()->statuses();

        return $statuses instanceof ServiceStatusesFailure ? StatusGroupsUnavailable::DatabaseFailed : array_map(self::statusView(...), $statuses);
    }

    /**
     * Creates a status at the end of the order when the ID is null,
     * otherwise changes it.
     */
    #[\NoDiscard]
    public function saveStatus(?string $id, string $displayName): SaveStatusFailure|StatusView
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new SaveStatusDenied($denied->principalIsAnonymous);
        }
        $status = $this->assembly()->members()->saveStatus($id, $displayName);
        if ($status instanceof ServiceSaveStatusFailure) {
            return match ($status) {
                ServiceSaveStatusFailure::UnknownStatus => SaveStatusRefused::UnknownStatus,
                ServiceSaveStatusFailure::RandomnessFailed => SaveStatusRefused::RandomnessFailed,
                ServiceSaveStatusFailure::DatabaseFailed => SaveStatusRefused::DatabaseFailed,
            };
        }

        return self::statusView($status);
    }

    /**
     * Puts the statuses in the order of the IDs; unknown IDs are ignored.
     *
     * @param list<string> $ids
     *
     * @return list<StatusView>|ReorderStatusesFailure in the new order
     */
    #[\NoDiscard]
    public function reorderStatuses(array $ids): array|ReorderStatusesFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new ReorderStatusesDenied($denied->principalIsAnonymous);
        }
        $members = $this->assembly()->members();
        if ($members->reorderStatuses($ids) instanceof ServiceReorderStatusesFailure) {
            return ReorderStatusesUnavailable::DatabaseFailed;
        }
        $statuses = $members->statuses();

        return $statuses instanceof ServiceStatusesFailure ? ReorderStatusesUnavailable::DatabaseFailed : array_map(self::statusView(...), $statuses);
    }

    /**
     * Deletes a status no member has ever had. The status deletion
     * listeners remove what other features keep about it in the same
     * transaction; if one fails, the status is kept.
     */
    #[\NoDiscard]
    public function deleteStatus(string $id): ?DeleteStatusFailure
    {
        $denied = $this->security->require(MembersPermission::AllManage);
        if (null !== $denied) {
            return new DeleteStatusDenied($denied->principalIsAnonymous);
        }
        $refused = $this->assembly()->members()->deleteStatus($id);

        return match ($refused) {
            null => null,
            ServiceDeleteStatusFailure::UnknownStatus => DeleteStatusRefused::UnknownStatus,
            ServiceDeleteStatusFailure::StatusInUse => DeleteStatusRefused::StatusInUse,
            ServiceDeleteStatusFailure::ListenerFailed => DeleteStatusRefused::ListenerFailed,
            ServiceDeleteStatusFailure::DatabaseFailed => DeleteStatusRefused::DatabaseFailed,
        };
    }

    private function fieldProvider(string $key): ?MemberFieldProvider
    {
        foreach ($this->fieldProviders as $provider) {
            if ($provider->key() === $key) {
                return $provider;
            }
        }

        return null;
    }

    private static function fieldGroupView(MemberFieldGroup $group): FieldGroupView
    {
        return new FieldGroupView(
            $group->key,
            $group->title,
            array_map(self::fieldView(...), $group->fields),
            array_map(static fn (MemberFieldLink $link): array => ['label' => $link->label, 'url' => $link->url], $group->links),
        );
    }

    private static function fieldView(MemberField $field): FieldView
    {
        return new FieldView($field->key, $field->label, $field->type->value, $field->required, $field->maxLength, $field->pattern, $field->hint, $field->value, $field->malformedDetail, $field->takenDetail);
    }

    /**
     * The member with its status changes, for the public methods, which
     * map the failure to their own.
     */
    #[\NoDiscard]
    private function details(string $id): MemberDetails|ServiceMemberFailure
    {
        $members = $this->assembly()->members();
        $member = $members->member($id);
        if ($member instanceof ServiceMemberFailure) {
            return $member;
        }
        $changes = $members->statusChanges($id);
        if ($changes instanceof StatusChangesFailure) {
            return ServiceMemberFailure::DatabaseFailed;
        }

        return new MemberDetails(
            $member->id,
            $member->firstName,
            $member->lastName,
            array_map(static fn (StatusChange $change): StatusChangeView => new StatusChangeView($change->id, $change->statusId, $change->since), $changes),
            $member->userRef,
            $this->security->principal()->holds(MembersPermission::ManageStatusChanges),
            $member->leftAt,
            $member->diedAt,
        );
    }

    /**
     * The permission to change the profile data of a member: the own one
     * for the caller's own member (ADR 036).
     */
    /**
     * Whether the account may lose its member: only administrators may
     * use the CMS without one (PRD 005).
     */
    #[\NoDiscard]
    private function mayRelease(?string $accountId): bool|NeedsMemberFailure
    {
        if (null === $accountId || null === $this->accounts) {
            return true;
        }
        $needs = $this->accounts->needsMember($accountId);

        return $needs instanceof NeedsMemberFailure ? $needs : !$needs;
    }

    /**
     * The member linked to the caller's account, from the group it adds to
     * the principal (ADR 036), or null without one.
     */
    private function ownMemberId(): ?string
    {
        foreach ($this->security->principal()->groupReferences as $reference) {
            if (str_starts_with($reference, self::OWN_MEMBER_GROUP)) {
                return substr($reference, strlen(self::OWN_MEMBER_GROUP));
            }
        }

        return null;
    }

    private function ownOrAny(string $memberId): MembersPermission
    {
        $own = in_array(self::OWN_MEMBER_GROUP.$memberId, $this->security->principal()->groupReferences, true);

        return $own ? MembersPermission::OwnManage : MembersPermission::AllManage;
    }

    private static function addressView(Address $address): AddressView
    {
        return new AddressView($address->label, $address->supplement, $address->street, $address->houseNumber, $address->postcode, $address->city, $address->region, $address->country, $address->latitude, $address->longitude);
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
        return $this->assembly ??= new MembersAssembly($this->persistence, $this->clock, $this->logger, $this->storageDirectory ?? '', $this->statusDeletionListeners);
    }
}
