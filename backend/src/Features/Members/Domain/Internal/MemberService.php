<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MembersRejected;
use Kcms\Features\Members\Domain\Model\MembersRejection;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Kcms\Features\Members\Domain\Ports\MemberStore;

/**
 * Members, their status history, and the statuses (PRD 005).
 */
final readonly class MemberService
{
    public function __construct(
        private MemberStore $store,
        private Clock $clock,
    ) {}

    /**
     * @return list<array{Member, ?string}>
     */
    public function membersWithCurrentStatus(): array
    {
        return $this->store->membersWithStatusOn($this->clock->now()->format('Y-m-d'));
    }

    /**
     * The member linked to the account, with its status today, or null.
     *
     * @return null|array{Member, ?MemberStatus}
     */
    public function memberOfUser(string $userRef): ?array
    {
        $today = $this->clock->now()->format('Y-m-d');
        $entry = $this->store->memberOfUserWithStatusOn($userRef, $today);
        if (null === $entry) {
            return null;
        }
        // From the day they left or died, the status no longer counts.
        $statusId = $entry[0]->isFormerOn($today) ? null : $entry[1];

        return [$entry[0], null === $statusId ? null : $this->store->status($statusId)];
    }

    /**
     * @throws MembersRejected if the member does not exist
     */
    public function member(string $id): Member
    {
        return $this->store->member($id) ?? throw new MembersRejected(MembersRejection::UnknownMember, 'No member has this ID.');
    }

    /**
     * @return list<StatusChange>
     */
    public function statusChanges(string $memberId): array
    {
        return $this->store->statusChanges($memberId);
    }

    /**
     * Links the account to the member, or removes the link with null.
     *
     * @throws MembersRejected if the member does not exist or the account is linked to another member
     */
    public function linkAccount(string $memberId, ?string $userRef): void
    {
        $this->member($memberId);
        $other = null === $userRef ? null : $this->memberOfUser($userRef);
        if (null !== $other && $other[0]->id !== $memberId) {
            throw new MembersRejected(MembersRejection::AccountLinked, 'The account is linked to another member.');
        }
        $this->store->linkUser($memberId, $userRef);
    }

    /**
     * Sets the days the member left and died, each YYYY-MM-DD or null.
     *
     * @throws MembersRejected if the member does not exist
     */
    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): Member
    {
        $this->member($memberId);
        $this->store->saveDates($memberId, $leftAt, $diedAt);

        return $this->member($memberId);
    }

    /**
     * Whether the member had left or died by today.
     */
    public function isFormer(Member $member): bool
    {
        return $member->isFormerOn($this->clock->now()->format('Y-m-d'));
    }

    /**
     * @throws MembersRejected if a member to change does not exist
     */
    public function saveMember(?string $id, string $firstName, string $lastName): Member
    {
        if (null !== $id) {
            $this->member($id);
        }
        $member = new Member($id ?? Uuid::generate(), trim($firstName), trim($lastName));
        $this->store->saveMember($member, $this->clock->now());

        return $member;
    }

    /**
     * @throws MembersRejected if the member does not exist
     */
    public function deleteMember(string $id): void
    {
        $this->member($id);
        $this->store->deleteMember($id);
    }

    /**
     * @throws MembersRejected if the member or the status does not exist
     */
    public function addStatusChange(string $memberId, string $statusId, string $since): void
    {
        $this->member($memberId);
        $this->status($statusId);
        $this->store->addStatusChange($memberId, new StatusChange(Uuid::generate(), $statusId, $since));
    }

    /**
     * Corrects the status and date of a recorded change.
     *
     * @throws MembersRejected if the member, the status, or the change does not exist, or another change has the date
     */
    public function updateStatusChange(string $memberId, string $changeId, string $statusId, string $since): void
    {
        $this->member($memberId);
        $this->status($statusId);
        if ($this->store->hasStatusChangeOn($memberId, $since, $changeId)) {
            throw new MembersRejected(MembersRejection::StatusChangeDateTaken, 'The member has another status change on this date.');
        }
        if (!$this->store->updateStatusChange($memberId, new StatusChange($changeId, $statusId, $since))) {
            throw new MembersRejected(MembersRejection::UnknownStatusChange, 'The member has no status change with this ID.');
        }
    }

    /**
     * @throws MembersRejected if the member does not exist
     */
    public function removeStatusChange(string $memberId, string $changeId): void
    {
        $this->member($memberId);
        $this->store->removeStatusChange($memberId, $changeId);
    }

    /**
     * @return list<MemberStatus>
     */
    public function statuses(): array
    {
        return $this->store->statuses();
    }

    /**
     * @throws MembersRejected if a status to change does not exist
     */
    public function saveStatus(?string $id, string $displayName, bool $isMember): MemberStatus
    {
        $sortOrder = null === $id ? $this->store->nextStatusSortOrder() : $this->status($id)->sortOrder;
        $status = new MemberStatus($id ?? Uuid::generate(), trim($displayName), $sortOrder, $isMember);
        $this->store->saveStatus($status);

        return $status;
    }

    /**
     * Puts the statuses in the order of the IDs; others follow.
     *
     * @param list<string> $ids
     */
    public function reorderStatuses(array $ids): void
    {
        $this->store->reorderStatuses($ids);
    }

    /**
     * @throws MembersRejected if the status does not exist or a status change uses it
     */
    public function deleteStatus(string $id): void
    {
        $this->status($id);
        if ($this->store->isStatusUsed($id)) {
            throw new MembersRejected(MembersRejection::StatusInUse, 'A status change uses this status.');
        }
        $this->store->deleteStatus($id);
    }

    private function status(string $id): MemberStatus
    {
        return $this->store->status($id) ?? throw new MembersRejected(MembersRejection::UnknownStatus, 'No status has this ID.');
    }
}
