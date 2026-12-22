<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\StatusChange;

interface MemberStore
{
    /**
     * Every member with the ID of its status in effect on the day, or null.
     *
     * @return list<array{Member, ?string}> ordered by last and first name
     */
    public function membersWithStatusOn(string $day): array;

    /**
     * The member linked to the account, with the ID of its status in
     * effect on the day, or null if no member is linked.
     *
     * @return null|array{Member, ?string}
     */
    public function memberOfUserWithStatusOn(string $userRef, string $day): ?array;

    public function member(string $id): ?Member;

    /**
     * Saves the names; the account link changes only through linkUser().
     */
    public function saveMember(Member $member, \DateTimeImmutable $createdAt): void;

    public function linkUser(string $memberId, ?string $userRef): void;

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     */
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): void;

    public function deleteMember(string $id): void;

    /**
     * @return list<StatusChange> oldest first
     */
    public function statusChanges(string $memberId): array;

    /**
     * Records the change, replacing a change of the member on the same day.
     */
    public function addStatusChange(string $memberId, StatusChange $change): void;

    public function removeStatusChange(string $memberId, string $changeId): void;

    /**
     * Changes the status and date of a change of the member.
     *
     * @return bool whether the change exists
     */
    public function updateStatusChange(string $memberId, StatusChange $change): bool;

    /**
     * Whether the member has a change on the day other than the excluded one.
     */
    public function hasStatusChangeOn(string $memberId, string $since, string $excludedChangeId): bool;

    /**
     * @return list<MemberStatus> ordered by sort order and display name
     */
    public function statuses(): array;

    public function status(string $id): ?MemberStatus;

    public function saveStatus(MemberStatus $status): void;

    /**
     * The sort order after the last status.
     */
    public function nextStatusSortOrder(): int;

    /**
     * Numbers the statuses in the order of the IDs and moves every other
     * status behind them, keeping their order.
     *
     * @param list<string> $ids
     */
    public function reorderStatuses(array $ids): void;

    public function isStatusUsed(string $id): bool;

    public function deleteStatus(string $id): void;
}
