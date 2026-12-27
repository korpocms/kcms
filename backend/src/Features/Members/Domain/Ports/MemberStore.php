<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

use Kcms\Features\Members\Domain\Model\Contact;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberOrder;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\ProfileData;
use Kcms\Features\Members\Domain\Model\StatusChange;

interface MemberStore
{
    /**
     * Every member with the ID of its status in effect on the day, or null.
     *
     * @return list<array{Member, ?string}>|MembersWithStatusOnFailure ordered by last and first name
     */
    #[\NoDiscard]
    public function membersWithStatusOn(string $day): array|MembersWithStatusOnFailure;

    /**
     * Every member with only their names, account link, and the days they
     * left or died: cheaper than membersWithStatusOn() for lists of names.
     *
     * @return list<Member>|MembersByNameFailure ordered by last and first name
     */
    #[\NoDiscard]
    public function membersByName(): array|MembersByNameFailure;

    /**
     * The members who had neither left nor died by the day, each with the
     * ID of its status in effect on the day and its profile contact
     * address, each null without one.
     *
     * @return CurrentMembersOnFailure|list<array{Member, ?string, ?string}> ordered by last and first name
     */
    #[\NoDiscard]
    public function currentMembersOn(string $day): array|CurrentMembersOnFailure;

    /**
     * The contact data of the members who had neither left nor died by the
     * day, also of those without any; empty texts are null.
     *
     * @return ContactsOnFailure|list<Contact> ordered by last and first name
     */
    #[\NoDiscard]
    public function contactsOn(string $day): array|ContactsOnFailure;

    /**
     * The member linked to the account, with the ID of its status in
     * effect on the day, or null.
     *
     * @return array{Member, ?string}|MemberOfUserWithStatusOnFailure NotFound if no member is linked
     */
    #[\NoDiscard]
    public function memberOfUserWithStatusOn(string $userRef, string $day): array|MemberOfUserWithStatusOnFailure;

    /**
     * A page of the members the filter finds, each with the ID of its
     * status today, or null.
     *
     * @return list<array{Member, ?string}>|SearchMembersFailure
     */
    #[\NoDiscard]
    public function searchMembers(MemberFilter $filter, MemberOrder $order, int $offset, int $limit): array|SearchMembersFailure;

    /**
     * How many members the filter finds.
     */
    #[\NoDiscard]
    public function countMembers(MemberFilter $filter): CountMembersFailure|int;

    /**
     * The names, nickname, and days left and died of every member the
     * filter finds, each with the ID of its status today, or null, for
     * matching in PHP. The members carry no account, join day, or photo.
     *
     * @return list<array{Member, ?string}>|MemberNamesFailure ordered by last and first name
     */
    #[\NoDiscard]
    public function memberNames(MemberFilter $filter): array|MemberNamesFailure;

    #[\NoDiscard]
    public function findMember(string $id): FindMemberFailure|Member;

    /**
     * Saves the names; the account link changes only through linkUser().
     */
    #[\NoDiscard]
    public function saveMember(Member $member, \DateTimeImmutable $createdAt): ?SaveMemberFailure;

    /**
     * Saves a new member with its first status change, both or neither.
     */
    #[\NoDiscard]
    public function createMember(Member $member, \DateTimeImmutable $createdAt, StatusChange $first): ?CreateMemberFailure;

    #[\NoDiscard]
    public function linkUser(string $memberId, ?string $userRef): ?LinkUserFailure;

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     */
    #[\NoDiscard]
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): ?SaveDatesFailure;

    #[\NoDiscard]
    public function deleteMember(string $id): ?DeleteMemberFailure;

    /**
     * @return list<StatusChange>|StatusChangesFailure oldest first
     */
    #[\NoDiscard]
    public function statusChanges(string $memberId): array|StatusChangesFailure;

    /**
     * The changes of every member from from to before to, each
     * YYYY-MM-DD, as the member ID and the change.
     *
     * @return list<array{string, StatusChange}>|StatusChangesBetweenFailure oldest first
     */
    #[\NoDiscard]
    public function statusChangesBetween(string $from, string $to): array|StatusChangesBetweenFailure;

    /**
     * The day of birth, YYYY-MM-DD, of every member who has one, by
     * member ID.
     *
     * @return array<string, string>|BirthDatesFailure
     */
    #[\NoDiscard]
    public function birthDates(): array|BirthDatesFailure;

    /**
     * Records the change, replacing a change of the member on the same day.
     */
    #[\NoDiscard]
    public function addStatusChange(string $memberId, StatusChange $change): ?AddStatusChangeFailure;

    #[\NoDiscard]
    public function removeStatusChange(string $memberId, string $changeId): ?RemoveStatusChangeFailure;

    /**
     * Changes the status and date of a change of the member: NotFound if
     * the member has no change with its ID.
     */
    #[\NoDiscard]
    public function updateStatusChange(string $memberId, StatusChange $change): ?UpdateStatusChangeFailure;

    /**
     * Whether the member has a change on the day other than the excluded one.
     */
    #[\NoDiscard]
    public function hasStatusChangeOn(string $memberId, string $since, string $excludedChangeId): bool|HasStatusChangeOnFailure;

    /**
     * @return list<MemberStatus>|StatusesFailure ordered by sort order and display name
     */
    #[\NoDiscard]
    public function statuses(): array|StatusesFailure;

    #[\NoDiscard]
    public function findStatus(string $id): FindStatusFailure|MemberStatus;

    #[\NoDiscard]
    public function saveStatus(MemberStatus $status): ?SaveStatusFailure;

    /**
     * The sort order after the last status.
     */
    #[\NoDiscard]
    public function nextStatusSortOrder(): int|NextStatusSortOrderFailure;

    /**
     * Numbers the statuses in the order of the IDs and moves every other
     * status behind them, keeping their order.
     *
     * @param list<string> $ids
     */
    #[\NoDiscard]
    public function reorderStatuses(array $ids): ?ReorderStatusesFailure;

    #[\NoDiscard]
    public function isStatusUsed(string $id): bool|IsStatusUsedFailure;

    #[\NoDiscard]
    public function deleteStatus(string $id): ?DeleteStatusFailure;

    /**
     * The profile data of an existing member; a member without any has
     * empty data.
     */
    #[\NoDiscard]
    public function profileData(string $memberId): ProfileData|ProfileDataFailure;

    /**
     * Saves every field of the profile data except the photo type.
     */
    #[\NoDiscard]
    public function saveProfileData(string $memberId, ProfileData $data): ?SaveProfileDataFailure;

    /**
     * Records the day the member confirmed the address at the index,
     * counted from 0; nothing happens without an address there.
     */
    #[\NoDiscard]
    public function confirmAddress(string $memberId, int $index, string $day): ?ConfirmAddressFailure;

    /**
     * Records the day the member confirmed the e-mail address; nothing
     * happens without one.
     */
    #[\NoDiscard]
    public function confirmEmail(string $memberId, string $day): ?ConfirmEmailFailure;

    /**
     * Records the media type of the member's stored photo, or null without one.
     */
    #[\NoDiscard]
    public function savePhotoType(string $memberId, ?string $photoType): ?SavePhotoTypeFailure;
}
