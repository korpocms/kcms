<?php

declare(strict_types=1);

namespace Kcms\Features\Members\DataAccess;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Members\Domain\Model\Member;
use Kcms\Features\Members\Domain\Model\MemberStatus;
use Kcms\Features\Members\Domain\Model\StatusChange;
use Kcms\Features\Members\Domain\Ports\MemberStore;

/**
 * The tables of the Members feature, read and written with plain SQL.
 */
final readonly class SqlMemberStore implements MemberStore
{
    // The unique index (member_id, since) answers the subquery per member
    // with one seek, without window functions.
    private const string WITH_STATUS = 'SELECT '.self::COLUMNS.', (
            SELECT h.status_id FROM members_member_status h
            WHERE h.member_id = m.id AND h.since <= ?
            ORDER BY h.since DESC LIMIT 1
        ) AS status_id
        FROM members_member m';

    private const string COLUMNS = 'm.id, m.first_name, m.last_name, m.user_ref, m.left_at, m.died_at, (
            SELECT MIN(j.since) FROM members_member_status j WHERE j.member_id = m.id
        ) AS joined_on';

    public function __construct(private Persistence $persistence) {}

    public function membersWithStatusOn(string $day): array
    {
        return array_map(
            self::withStatusOf(...),
            $this->persistence->fetchAll(self::WITH_STATUS.' ORDER BY m.last_name, m.first_name, m.id', [$day]),
        );
    }

    public function memberOfUserWithStatusOn(string $userRef, string $day): ?array
    {
        $rows = $this->persistence->fetchAll(self::WITH_STATUS.' WHERE m.user_ref = ?', [$day, $userRef]);

        return [] === $rows ? null : self::withStatusOf($rows[0]);
    }

    public function member(string $id): ?Member
    {
        $rows = $this->persistence->fetchAll('SELECT '.self::COLUMNS.' FROM members_member m WHERE m.id = ?', [$id]);

        return [] === $rows ? null : self::memberOf($rows[0]);
    }

    public function saveMember(Member $member, \DateTimeImmutable $createdAt): void
    {
        $this->persistence->executeStatement(
            'INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE first_name = VALUES(first_name), last_name = VALUES(last_name)',
            [$member->id, $member->firstName, $member->lastName, $createdAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s')],
        );
    }

    public function linkUser(string $memberId, ?string $userRef): void
    {
        $this->persistence->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$userRef, $memberId]);
    }

    public function saveDates(string $memberId, ?string $leftAt, ?string $diedAt): void
    {
        $this->persistence->executeStatement('UPDATE members_member SET left_at = ?, died_at = ? WHERE id = ?', [$leftAt, $diedAt, $memberId]);
    }

    public function deleteMember(string $id): void
    {
        $this->persistence->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
    }

    public function statusChanges(string $memberId): array
    {
        return array_map(
            static fn (array $row): StatusChange => new StatusChange(self::string($row, 'id'), self::string($row, 'status_id'), self::string($row, 'since')),
            $this->persistence->fetchAll('SELECT id, status_id, since FROM members_member_status WHERE member_id = ? ORDER BY since', [$memberId]),
        );
    }

    public function addStatusChange(string $memberId, StatusChange $change): void
    {
        $this->persistence->executeStatement('DELETE FROM members_member_status WHERE member_id = ? AND since = ?', [$memberId, $change->since]);
        $this->persistence->executeStatement(
            'INSERT INTO members_member_status (id, member_id, status_id, since) VALUES (?, ?, ?, ?)',
            [$change->id, $memberId, $change->statusId, $change->since],
        );
    }

    public function updateStatusChange(string $memberId, StatusChange $change): bool
    {
        $exists = [] !== $this->persistence->fetchAll('SELECT 1 FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $change->id]);
        if ($exists) {
            $this->persistence->executeStatement(
                'UPDATE members_member_status SET status_id = ?, since = ? WHERE member_id = ? AND id = ?',
                [$change->statusId, $change->since, $memberId, $change->id],
            );
        }

        return $exists;
    }

    public function hasStatusChangeOn(string $memberId, string $since, string $excludedChangeId): bool
    {
        return [] !== $this->persistence->fetchAll(
            'SELECT 1 FROM members_member_status WHERE member_id = ? AND since = ? AND id <> ? LIMIT 1',
            [$memberId, $since, $excludedChangeId],
        );
    }

    public function removeStatusChange(string $memberId, string $changeId): void
    {
        $this->persistence->executeStatement('DELETE FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $changeId]);
    }

    public function statuses(): array
    {
        return array_map(self::statusOf(...), $this->persistence->fetchAll('SELECT * FROM members_status ORDER BY sort_order, display_name, id'));
    }

    public function status(string $id): ?MemberStatus
    {
        $rows = $this->persistence->fetchAll('SELECT * FROM members_status WHERE id = ?', [$id]);

        return [] === $rows ? null : self::statusOf($rows[0]);
    }

    public function saveStatus(MemberStatus $status): void
    {
        $this->persistence->executeStatement(
            'INSERT INTO members_status (id, display_name, sort_order, is_member) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), sort_order = VALUES(sort_order), is_member = VALUES(is_member)',
            [$status->id, $status->displayName, $status->sortOrder, $status->isMember ? 1 : 0],
        );
    }

    public function nextStatusSortOrder(): int
    {
        $rows = $this->persistence->fetchAll('SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM members_status');

        return (int) self::string($rows[0], 'next');
    }

    public function reorderStatuses(array $ids): void
    {
        $others = array_values(array_diff(array_map(static fn (MemberStatus $status): string => $status->id, $this->statuses()), $ids));
        foreach ([...$ids, ...$others] as $position => $id) {
            $this->persistence->executeStatement('UPDATE members_status SET sort_order = ? WHERE id = ?', [$position, $id]);
        }
    }

    public function isStatusUsed(string $id): bool
    {
        return [] !== $this->persistence->fetchAll('SELECT 1 FROM members_member_status WHERE status_id = ? LIMIT 1', [$id]);
    }

    public function deleteStatus(string $id): void
    {
        $this->persistence->executeStatement('DELETE FROM members_status WHERE id = ?', [$id]);
    }

    /**
     * @param array<string, mixed> $row
     *
     * @return array{Member, ?string}
     */
    private static function withStatusOf(array $row): array
    {
        return [self::memberOf($row), null === $row['status_id'] ? null : self::string($row, 'status_id')];
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function memberOf(array $row): Member
    {
        return new Member(
            self::string($row, 'id'),
            self::string($row, 'first_name'),
            self::string($row, 'last_name'),
            self::optional($row, 'user_ref'),
            self::optional($row, 'left_at'),
            self::optional($row, 'died_at'),
            self::optional($row, 'joined_on'),
        );
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function optional(array $row, string $column): ?string
    {
        return null === ($row[$column] ?? null) ? null : self::string($row, $column);
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function statusOf(array $row): MemberStatus
    {
        return new MemberStatus(self::string($row, 'id'), self::string($row, 'display_name'), (int) self::string($row, 'sort_order'), '1' === self::string($row, 'is_member'));
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new \UnexpectedValueException("The column {$column} is not a scalar value.");
        }

        return (string) $value;
    }
}
