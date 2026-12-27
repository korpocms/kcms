<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Members\Domain\Extensions\StatusDeletedFailure;
use Kcms\Features\Members\Domain\Extensions\StatusDeletionListener;
use Kcms\Features\Members\Domain\Model\Address;
use Kcms\Features\Members\Domain\Model\Contact;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Kcms\Features\Members\Domain\Ports\AddStatusChangeFailure as StoreAddStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\BeginTransactionFailure;
use Kcms\Features\Members\Domain\Ports\BirthDatesFailure as StoreBirthDatesFailure;
use Kcms\Features\Members\Domain\Ports\CommitTransactionFailure;
use Kcms\Features\Members\Domain\Ports\ConfirmAddressFailure as StoreConfirmAddressFailure;
use Kcms\Features\Members\Domain\Ports\ConfirmEmailFailure as StoreConfirmEmailFailure;
use Kcms\Features\Members\Domain\Ports\ContactsOnFailure;
use Kcms\Features\Members\Domain\Ports\CreateMemberFailure as StoreCreateMemberFailure;
use Kcms\Features\Members\Domain\Ports\CurrentMembersOnFailure;
use Kcms\Features\Members\Domain\Ports\DeleteMemberFailure as StoreDeleteMemberFailure;
use Kcms\Features\Members\Domain\Ports\DeleteStatusFailure as StoreDeleteStatusFailure;
use Kcms\Features\Members\Domain\Ports\FindMemberFailure;
use Kcms\Features\Members\Domain\Ports\FindStatusFailure;
use Kcms\Features\Members\Domain\Ports\HasStatusChangeOnFailure;
use Kcms\Features\Members\Domain\Ports\IsStatusUsedFailure;
use Kcms\Features\Members\Domain\Ports\LinkUserFailure;
use Kcms\Features\Members\Domain\Ports\MemberOfUserWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\MembersByNameFailure as StoreMembersByNameFailure;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use Kcms\Features\Members\Domain\Ports\MembersWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\NextStatusSortOrderFailure;
use Kcms\Features\Members\Domain\Ports\ProfileDataFailure as StoreProfileDataFailure;
use Kcms\Features\Members\Domain\Ports\RemoveStatusChangeFailure as StoreRemoveStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\ReorderStatusesFailure as StoreReorderStatusesFailure;
use Kcms\Features\Members\Domain\Ports\SaveDatesFailure as StoreSaveDatesFailure;
use Kcms\Features\Members\Domain\Ports\SaveMemberFailure as StoreSaveMemberFailure;
use Kcms\Features\Members\Domain\Ports\SaveProfileDataFailure as StoreSaveProfileDataFailure;
use Kcms\Features\Members\Domain\Ports\SaveStatusFailure as StoreSaveStatusFailure;
use Kcms\Features\Members\Domain\Ports\StatusChangesBetweenFailure as StoreStatusChangesBetweenFailure;
use Kcms\Features\Members\Domain\Ports\StatusChangesFailure as StoreStatusChangesFailure;
use Kcms\Features\Members\Domain\Ports\StatusesFailure as StoreStatusesFailure;
use Kcms\Features\Members\Domain\Ports\Transaction;
use Kcms\Features\Members\Domain\Ports\UpdateStatusChangeFailure as StoreUpdateStatusChangeFailure;
use Psr\Log\LoggerInterface;

/**
 * Members, their status history, and the statuses (PRD 005).
 */
final readonly class MemberService
{
    /**
     * @param list<StatusDeletionListener> $statusDeletionListeners the features that remove their data of a deleted status
     */
    public function __construct(
        private MemberStore $store,
        private Clock $clock,
        private Transaction $transaction,
        private LoggerInterface $logger,
        private array $statusDeletionListeners = [],
    ) {}

    /**
     * @return list<array{Member, ?string}>|MembersWithCurrentStatusFailure
     */
    #[\NoDiscard]
    public function membersWithCurrentStatus(): array|MembersWithCurrentStatusFailure
    {
        $members = $this->store->membersWithStatusOn($this->today());

        return $members instanceof MembersWithStatusOnFailure ? MembersWithCurrentStatusFailure::DatabaseFailed : $members;
    }

    /**
     * Every member with only their names, account link, and the days they
     * left or died, ordered by last and first name.
     *
     * @return list<Member>|MembersByNameFailure
     */
    #[\NoDiscard]
    public function membersByName(): array|MembersByNameFailure
    {
        $members = $this->store->membersByName();

        return $members instanceof StoreMembersByNameFailure ? MembersByNameFailure::DatabaseFailed : $members;
    }

    /**
     * The members who count as members today, each with its status today
     * and its profile contact address, each null without one.
     *
     * @return CurrentMembersFailure|list<array{Member, ?string, ?string}>
     */
    #[\NoDiscard]
    public function currentMembers(): array|CurrentMembersFailure
    {
        $members = $this->store->currentMembersOn($this->today());

        return $members instanceof CurrentMembersOnFailure ? CurrentMembersFailure::DatabaseFailed : $members;
    }

    /**
     * The contact data of the members who count as members today, also of
     * those without any.
     *
     * @return ContactsFailure|list<Contact>
     */
    #[\NoDiscard]
    public function contacts(): array|ContactsFailure
    {
        $contacts = $this->store->contactsOn($this->today());

        return $contacts instanceof ContactsOnFailure ? ContactsFailure::DatabaseFailed : $contacts;
    }

    /**
     * The member linked to the account, with its status today.
     *
     * @return array{Member, ?MemberStatus}|MemberOfUserFailure
     */
    #[\NoDiscard]
    public function memberOfUser(string $userRef): array|MemberOfUserFailure
    {
        $today = $this->today();
        $entry = $this->store->memberOfUserWithStatusOn($userRef, $today);
        if ($entry instanceof MemberOfUserWithStatusOnFailure) {
            return match ($entry) {
                MemberOfUserWithStatusOnFailure::NotFound => MemberOfUserFailure::NotLinked,
                MemberOfUserWithStatusOnFailure::DatabaseFailed => MemberOfUserFailure::DatabaseFailed,
            };
        }
        [$member, $statusId] = $entry;
        // From the day they left or died, the status no longer counts.
        if (null === $statusId || $member->isFormerOn($today)) {
            return [$member, null];
        }
        $status = $this->store->findStatus($statusId);
        if ($status instanceof FindStatusFailure) {
            return match ($status) {
                FindStatusFailure::NotFound => [$member, null],
                FindStatusFailure::DatabaseFailed => MemberOfUserFailure::DatabaseFailed,
            };
        }

        return [$member, $status];
    }

    #[\NoDiscard]
    public function member(string $id): Member|MemberFailure
    {
        $member = $this->store->findMember($id);
        if ($member instanceof FindMemberFailure) {
            return match ($member) {
                FindMemberFailure::NotFound => MemberFailure::UnknownMember,
                FindMemberFailure::DatabaseFailed => MemberFailure::DatabaseFailed,
            };
        }

        return $member;
    }

    /**
     * @return list<StatusChange>|StatusChangesFailure
     */
    #[\NoDiscard]
    public function statusChanges(string $memberId): array|StatusChangesFailure
    {
        $changes = $this->store->statusChanges($memberId);

        return $changes instanceof StoreStatusChangesFailure ? StatusChangesFailure::DatabaseFailed : $changes;
    }

    /**
     * The ID of the status in effect today: the latest of the changes on
     * or before it, or null if none is.
     *
     * @param list<StatusChange> $changes a member's changes, oldest first
     */
    public function statusToday(array $changes): ?string
    {
        $today = $this->today();
        $statusId = null;
        foreach ($changes as $change) {
            if ($change->since <= $today) {
                $statusId = $change->statusId;
            }
        }

        return $statusId;
    }

    /**
     * @return list<array{string, StatusChange}>|StatusChangesBetweenFailure the member ID and the change, oldest first
     */
    #[\NoDiscard]
    public function statusChangesBetween(string $from, string $to): array|StatusChangesBetweenFailure
    {
        $changes = $this->store->statusChangesBetween($from, $to);

        return $changes instanceof StoreStatusChangesBetweenFailure ? StatusChangesBetweenFailure::DatabaseFailed : $changes;
    }

    /**
     * @return array<string, string>|BirthDatesFailure the day of birth, YYYY-MM-DD, by member ID
     */
    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure
    {
        $dates = $this->store->birthDates();

        return $dates instanceof StoreBirthDatesFailure ? BirthDatesFailure::DatabaseFailed : $dates;
    }

    /**
     * The day of the next birthday of someone born on birthDate, if it
     * falls within a week from today.
     */
    public function upcomingBirthday(string $birthDate): ?string
    {
        return UpcomingBirthday::within($birthDate, $this->today());
    }

    /**
     * Links the account to the member, or removes the link with null.
     */
    #[\NoDiscard]
    public function linkAccount(string $memberId, ?string $userRef): ?LinkAccountFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => LinkAccountFailure::UnknownMember,
                MemberFailure::DatabaseFailed => LinkAccountFailure::DatabaseFailed,
            };
        }
        if (null !== $userRef) {
            $other = $this->store->memberOfUserWithStatusOn($userRef, $this->today());
            if ($other instanceof MemberOfUserWithStatusOnFailure) {
                if (MemberOfUserWithStatusOnFailure::DatabaseFailed === $other) {
                    return LinkAccountFailure::DatabaseFailed;
                }
            } elseif ($other[0]->id !== $memberId) {
                return LinkAccountFailure::AccountLinked;
            }
        }

        return $this->store->linkUser($memberId, $userRef) instanceof LinkUserFailure ? LinkAccountFailure::DatabaseFailed : null;
    }

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     */
    #[\NoDiscard]
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): ?SaveDatesFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => SaveDatesFailure::UnknownMember,
                MemberFailure::DatabaseFailed => SaveDatesFailure::DatabaseFailed,
            };
        }

        return $this->store->saveDates($memberId, $leftAt, $diedAt) instanceof StoreSaveDatesFailure ? SaveDatesFailure::DatabaseFailed : null;
    }

    /**
     * The profile data of an existing member; check the member first.
     */
    #[\NoDiscard]
    public function profileData(string $memberId): ProfileData|ProfileDataFailure
    {
        $data = $this->store->profileData($memberId);

        return $data instanceof StoreProfileDataFailure ? ProfileDataFailure::DatabaseFailed : $data;
    }

    /**
     * Saves the profile data after trimming it; empty texts become null.
     * The photo type stays as it is. A new or changed e-mail address or
     * address counts as confirmed today.
     */
    #[\NoDiscard]
    public function saveProfileData(string $memberId, ProfileData $data): ?SaveProfileDataFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => SaveProfileDataFailure::UnknownMember,
                MemberFailure::DatabaseFailed => SaveProfileDataFailure::DatabaseFailed,
            };
        }
        $clean = $this->cleanProfileData($data);
        if ($clean instanceof SaveProfileDataFailure) {
            return $clean;
        }
        $stored = $this->store->profileData($memberId);
        if ($stored instanceof StoreProfileDataFailure) {
            return SaveProfileDataFailure::DatabaseFailed;
        }

        return $this->store->saveProfileData($memberId, ProfileTasks::confirmed($clean, $stored, $this->today())) instanceof StoreSaveProfileDataFailure ? SaveProfileDataFailure::DatabaseFailed : null;
    }

    /**
     * Records that the member confirmed the address at the index, counted
     * from 0, today; nothing happens without an address there.
     */
    #[\NoDiscard]
    public function confirmAddress(string $memberId, int $index): ?ConfirmAddressFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => ConfirmAddressFailure::UnknownMember,
                MemberFailure::DatabaseFailed => ConfirmAddressFailure::DatabaseFailed,
            };
        }

        return $this->store->confirmAddress($memberId, $index, $this->today()) instanceof StoreConfirmAddressFailure ? ConfirmAddressFailure::DatabaseFailed : null;
    }

    /**
     * Records that the member confirmed the e-mail address today; nothing
     * happens without one.
     */
    #[\NoDiscard]
    public function confirmEmail(string $memberId): ?ConfirmEmailFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => ConfirmEmailFailure::UnknownMember,
                MemberFailure::DatabaseFailed => ConfirmEmailFailure::DatabaseFailed,
            };
        }

        return $this->store->confirmEmail($memberId, $this->today()) instanceof StoreConfirmEmailFailure ? ConfirmEmailFailure::DatabaseFailed : null;
    }

    /**
     * Whether the member had left or died by today.
     */
    public function isFormer(Member $member): bool
    {
        return $member->isFormerOn($this->today());
    }

    /**
     * Creates a member with their first status, both or neither.
     */
    #[\NoDiscard]
    public function createMember(string $firstName, string $lastName, string $statusId, string $since): CreateMemberFailure|Member
    {
        $status = $this->store->findStatus($statusId);
        if ($status instanceof FindStatusFailure) {
            return match ($status) {
                FindStatusFailure::NotFound => CreateMemberFailure::UnknownStatus,
                FindStatusFailure::DatabaseFailed => CreateMemberFailure::DatabaseFailed,
            };
        }
        $id = Uuid::generate();
        $changeId = Uuid::generate();
        if ($id instanceof GenerateUuidFailure || $changeId instanceof GenerateUuidFailure) {
            return CreateMemberFailure::RandomnessFailed;
        }
        $member = new Member($id, trim($firstName), trim($lastName));

        return $this->store->createMember($member, $this->clock->now(), new StatusChange($changeId, $statusId, $since)) instanceof StoreCreateMemberFailure
            ? CreateMemberFailure::DatabaseFailed
            : $member;
    }

    #[\NoDiscard]
    public function renameMember(string $id, string $firstName, string $lastName): Member|SaveMemberFailure
    {
        $existing = $this->member($id);
        if ($existing instanceof MemberFailure) {
            return match ($existing) {
                MemberFailure::UnknownMember => SaveMemberFailure::UnknownMember,
                MemberFailure::DatabaseFailed => SaveMemberFailure::DatabaseFailed,
            };
        }
        $member = new Member($id, trim($firstName), trim($lastName));

        return $this->store->saveMember($member, $this->clock->now()) instanceof StoreSaveMemberFailure ? SaveMemberFailure::DatabaseFailed : $member;
    }

    #[\NoDiscard]
    public function deleteMember(string $id): ?DeleteMemberFailure
    {
        $member = $this->member($id);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => DeleteMemberFailure::UnknownMember,
                MemberFailure::DatabaseFailed => DeleteMemberFailure::DatabaseFailed,
            };
        }

        return $this->store->deleteMember($id) instanceof StoreDeleteMemberFailure ? DeleteMemberFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function addStatusChange(string $memberId, string $statusId, string $since): ?AddStatusChangeFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => AddStatusChangeFailure::UnknownMember,
                MemberFailure::DatabaseFailed => AddStatusChangeFailure::DatabaseFailed,
            };
        }
        $status = $this->store->findStatus($statusId);
        if ($status instanceof FindStatusFailure) {
            return match ($status) {
                FindStatusFailure::NotFound => AddStatusChangeFailure::UnknownStatus,
                FindStatusFailure::DatabaseFailed => AddStatusChangeFailure::DatabaseFailed,
            };
        }
        $id = Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return AddStatusChangeFailure::RandomnessFailed;
        }

        return $this->store->addStatusChange($memberId, new StatusChange($id, $statusId, $since)) instanceof StoreAddStatusChangeFailure
            ? AddStatusChangeFailure::DatabaseFailed
            : null;
    }

    /**
     * Corrects the status and date of a recorded change.
     */
    #[\NoDiscard]
    public function updateStatusChange(string $memberId, string $changeId, string $statusId, string $since): ?UpdateStatusChangeFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => UpdateStatusChangeFailure::UnknownMember,
                MemberFailure::DatabaseFailed => UpdateStatusChangeFailure::DatabaseFailed,
            };
        }
        $status = $this->store->findStatus($statusId);
        if ($status instanceof FindStatusFailure) {
            return match ($status) {
                FindStatusFailure::NotFound => UpdateStatusChangeFailure::UnknownStatus,
                FindStatusFailure::DatabaseFailed => UpdateStatusChangeFailure::DatabaseFailed,
            };
        }
        $taken = $this->store->hasStatusChangeOn($memberId, $since, $changeId);
        if ($taken instanceof HasStatusChangeOnFailure) {
            return UpdateStatusChangeFailure::DatabaseFailed;
        }
        if ($taken) {
            return UpdateStatusChangeFailure::StatusChangeDateTaken;
        }
        $updated = $this->store->updateStatusChange($memberId, new StatusChange($changeId, $statusId, $since));
        if (null !== $updated) {
            return match ($updated) {
                StoreUpdateStatusChangeFailure::NotFound => UpdateStatusChangeFailure::UnknownStatusChange,
                StoreUpdateStatusChangeFailure::DatabaseFailed => UpdateStatusChangeFailure::DatabaseFailed,
            };
        }

        return null;
    }

    #[\NoDiscard]
    public function removeStatusChange(string $memberId, string $changeId): ?RemoveStatusChangeFailure
    {
        $member = $this->member($memberId);
        if ($member instanceof MemberFailure) {
            return match ($member) {
                MemberFailure::UnknownMember => RemoveStatusChangeFailure::UnknownMember,
                MemberFailure::DatabaseFailed => RemoveStatusChangeFailure::DatabaseFailed,
            };
        }

        $changes = $this->store->statusChanges($memberId);
        if ($changes instanceof StoreStatusChangesFailure) {
            return RemoveStatusChangeFailure::DatabaseFailed;
        }
        if ([$changeId] === array_map(static fn (StatusChange $change): string => $change->id, $changes)) {
            return RemoveStatusChangeFailure::LastStatusChange;
        }

        return $this->store->removeStatusChange($memberId, $changeId) instanceof StoreRemoveStatusChangeFailure ? RemoveStatusChangeFailure::DatabaseFailed : null;
    }

    /**
     * @return list<MemberStatus>|StatusesFailure
     */
    #[\NoDiscard]
    public function statuses(): array|StatusesFailure
    {
        $statuses = $this->store->statuses();

        return $statuses instanceof StoreStatusesFailure ? StatusesFailure::DatabaseFailed : $statuses;
    }

    #[\NoDiscard]
    public function saveStatus(?string $id, string $displayName): MemberStatus|SaveStatusFailure
    {
        if (null === $id) {
            $sortOrder = $this->store->nextStatusSortOrder();
            if ($sortOrder instanceof NextStatusSortOrderFailure) {
                return SaveStatusFailure::DatabaseFailed;
            }
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return SaveStatusFailure::RandomnessFailed;
            }
        } else {
            $existing = $this->store->findStatus($id);
            if ($existing instanceof FindStatusFailure) {
                return match ($existing) {
                    FindStatusFailure::NotFound => SaveStatusFailure::UnknownStatus,
                    FindStatusFailure::DatabaseFailed => SaveStatusFailure::DatabaseFailed,
                };
            }
            $sortOrder = $existing->sortOrder;
        }
        $status = new MemberStatus($id, trim($displayName), $sortOrder);

        return $this->store->saveStatus($status) instanceof StoreSaveStatusFailure ? SaveStatusFailure::DatabaseFailed : $status;
    }

    /**
     * Puts the statuses in the order of the IDs; others follow.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderStatuses(array $ids): ?ReorderStatusesFailure
    {
        return $this->store->reorderStatuses($ids) instanceof StoreReorderStatusesFailure ? ReorderStatusesFailure::DatabaseFailed : null;
    }

    #[\NoDiscard]
    public function deleteStatus(string $id): ?DeleteStatusFailure
    {
        $status = $this->store->findStatus($id);
        if ($status instanceof FindStatusFailure) {
            return match ($status) {
                FindStatusFailure::NotFound => DeleteStatusFailure::UnknownStatus,
                FindStatusFailure::DatabaseFailed => DeleteStatusFailure::DatabaseFailed,
            };
        }
        $used = $this->store->isStatusUsed($id);
        if ($used instanceof IsStatusUsedFailure) {
            return DeleteStatusFailure::DatabaseFailed;
        }
        if ($used) {
            return DeleteStatusFailure::StatusInUse;
        }

        if ($this->transaction->begin() instanceof BeginTransactionFailure) {
            return DeleteStatusFailure::DatabaseFailed;
        }
        $committed = false;

        try {
            $failure = $this->deleteStatusInTransaction($id);
            if (null !== $failure) {
                return $failure;
            }
            if ($this->transaction->commit() instanceof CommitTransactionFailure) {
                return DeleteStatusFailure::DatabaseFailed;
            }
            $committed = true;
        } finally {
            if (!$committed) {
                $this->transaction->rollBack();
            }
        }

        return null;
    }

    /**
     * Deletes the status row, then tells the listeners, which write in the
     * same transaction. The first failing listener stops the deletion.
     */
    #[\NoDiscard]
    private function deleteStatusInTransaction(string $id): ?DeleteStatusFailure
    {
        if ($this->store->deleteStatus($id) instanceof StoreDeleteStatusFailure) {
            return DeleteStatusFailure::DatabaseFailed;
        }
        foreach ($this->statusDeletionListeners as $listener) {
            $failure = $listener->statusDeleted($id);
            if ($failure instanceof StatusDeletedFailure) {
                $this->logger->error('Data of a status not removed, so the status is kept', ['failure' => $failure, 'status' => $id]);

                return DeleteStatusFailure::ListenerFailed;
            }
        }

        return null;
    }

    #[\NoDiscard]
    private function cleanProfileData(ProfileData $data): ProfileData|SaveProfileDataFailure
    {
        if (count($data->addresses) > 4) {
            return SaveProfileDataFailure::TooManyAddresses;
        }
        $email = self::text($data->email);
        if (null !== $email && false === filter_var($email, FILTER_VALIDATE_EMAIL, FILTER_FLAG_EMAIL_UNICODE)) {
            return SaveProfileDataFailure::InvalidEmail;
        }
        if (!self::isPhone(self::text($data->mobile)) || !self::isPhone(self::text($data->phone))) {
            return SaveProfileDataFailure::InvalidPhone;
        }
        $birthDate = self::text($data->birthDate);
        if (null !== $birthDate) {
            $day = \DateTimeImmutable::createFromFormat('!Y-m-d', $birthDate);
            if (false === $day || $day->format('Y-m-d') !== $birthDate || $birthDate > $this->today()) {
                return SaveProfileDataFailure::InvalidBirthDate;
            }
        }
        $addresses = [];
        foreach ($data->addresses as $address) {
            $clean = self::cleanAddress($address);
            if ($clean instanceof SaveProfileDataFailure) {
                return $clean;
            }
            $addresses[] = $clean;
        }
        $clean = new ProfileData(
            self::text($data->nickname),
            $birthDate,
            self::text($data->birthPlace),
            self::text($data->vita),
            $email,
            self::text($data->mobile),
            self::text($data->phone),
            $addresses,
        );
        $tooLong = mb_strlen($clean->nickname ?? '') > 100 || mb_strlen($clean->birthPlace ?? '') > 100
            || mb_strlen($clean->vita ?? '') > 20000 || mb_strlen($clean->email ?? '') > 254
            || mb_strlen($clean->mobile ?? '') > 50 || mb_strlen($clean->phone ?? '') > 50;

        return $tooLong ? SaveProfileDataFailure::TooLong : $clean;
    }

    /** Whether the number is empty or plausible: E.164 allows at most 15 digits. */
    private static function isPhone(?string $number): bool
    {
        if (null === $number) {
            return true;
        }
        $digits = strlen(preg_replace('/\D/', '', $number) ?? '');

        return 1 === preg_match('~^\+?[0-9 ()/.-]+$~D', $number) && $digits >= 5 && $digits <= 15;
    }

    #[\NoDiscard]
    private static function cleanAddress(Address $address): Address|SaveProfileDataFailure
    {
        $label = self::text($address->label);
        $street = self::text($address->street);
        $postcode = self::text($address->postcode);
        $city = self::text($address->city);
        $country = self::text($address->country);
        $hasCoordinates = null !== $address->latitude || null !== $address->longitude;
        if (null === $label || null === $street || null === $postcode || null === $city || null === $country) {
            return SaveProfileDataFailure::InvalidAddress;
        }
        if ($hasCoordinates && (null === $address->latitude || null === $address->longitude || abs($address->latitude) > 90 || abs($address->longitude) > 180)) {
            return SaveProfileDataFailure::InvalidAddress;
        }
        $clean = new Address($label, self::text($address->supplement), $street, self::text($address->houseNumber), $postcode, $city, self::text($address->region), $country, $address->latitude, $address->longitude);
        $tooLong = mb_strlen($clean->label) > 100 || mb_strlen($clean->supplement ?? '') > 200 || mb_strlen($clean->street) > 200
            || mb_strlen($clean->houseNumber ?? '') > 20 || mb_strlen($clean->postcode) > 20 || mb_strlen($clean->city) > 100
            || mb_strlen($clean->region ?? '') > 100 || mb_strlen($clean->country) > 100;

        return $tooLong ? SaveProfileDataFailure::TooLong : $clean;
    }

    private static function text(?string $value): ?string
    {
        $trimmed = trim($value ?? '');

        return '' === $trimmed ? null : $trimmed;
    }

    private function today(): string
    {
        return $this->clock->now()->format('Y-m-d');
    }
}
