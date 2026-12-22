<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Kcms\Features\Members\Domain\Ports\AddStatusChangeFailure as StoreAddStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\DeleteMemberFailure as StoreDeleteMemberFailure;
use Kcms\Features\Members\Domain\Ports\DeleteStatusFailure as StoreDeleteStatusFailure;
use Kcms\Features\Members\Domain\Ports\FindMemberFailure;
use Kcms\Features\Members\Domain\Ports\FindStatusFailure;
use Kcms\Features\Members\Domain\Ports\HasStatusChangeOnFailure;
use Kcms\Features\Members\Domain\Ports\IsStatusUsedFailure;
use Kcms\Features\Members\Domain\Ports\LinkUserFailure;
use Kcms\Features\Members\Domain\Ports\MemberOfUserWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\MemberStore;
use Kcms\Features\Members\Domain\Ports\MembersWithStatusOnFailure;
use Kcms\Features\Members\Domain\Ports\NextStatusSortOrderFailure;
use Kcms\Features\Members\Domain\Ports\RemoveStatusChangeFailure as StoreRemoveStatusChangeFailure;
use Kcms\Features\Members\Domain\Ports\ReorderStatusesFailure as StoreReorderStatusesFailure;
use Kcms\Features\Members\Domain\Ports\SaveDatesFailure as StoreSaveDatesFailure;
use Kcms\Features\Members\Domain\Ports\SaveMemberFailure as StoreSaveMemberFailure;
use Kcms\Features\Members\Domain\Ports\SaveStatusFailure as StoreSaveStatusFailure;
use Kcms\Features\Members\Domain\Ports\StatusChangesFailure as StoreStatusChangesFailure;
use Kcms\Features\Members\Domain\Ports\StatusesFailure as StoreStatusesFailure;
use Kcms\Features\Members\Domain\Ports\UpdateStatusChangeFailure as StoreUpdateStatusChangeFailure;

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
     * @return list<array{Member, ?string}>|MembersWithCurrentStatusFailure
     */
    #[\NoDiscard]
    public function membersWithCurrentStatus(): array|MembersWithCurrentStatusFailure
    {
        $members = $this->store->membersWithStatusOn($this->today());

        return $members instanceof MembersWithStatusOnFailure ? MembersWithCurrentStatusFailure::DatabaseFailed : $members;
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
     * Whether the member had left or died by today.
     */
    public function isFormer(Member $member): bool
    {
        return $member->isFormerOn($this->today());
    }

    #[\NoDiscard]
    public function saveMember(?string $id, string $firstName, string $lastName): Member|SaveMemberFailure
    {
        if (null !== $id) {
            $existing = $this->member($id);
            if ($existing instanceof MemberFailure) {
                return match ($existing) {
                    MemberFailure::UnknownMember => SaveMemberFailure::UnknownMember,
                    MemberFailure::DatabaseFailed => SaveMemberFailure::DatabaseFailed,
                };
            }
        }
        $id ??= Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveMemberFailure::RandomnessFailed;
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

        return $this->store->deleteStatus($id) instanceof StoreDeleteStatusFailure ? DeleteStatusFailure::DatabaseFailed : null;
    }

    private function today(): string
    {
        return $this->clock->now()->format('Y-m-d');
    }
}
