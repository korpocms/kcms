<?php

declare(strict_types=1);

namespace Kcms\Features\Members\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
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
    private const string WITH_STATUS = 'SELECT m.id, m.first_name, m.last_name, m.user_ref, (
            SELECT h.status_id FROM members_member_status h
            WHERE h.member_id = m.id AND h.since <= ?
            ORDER BY h.since DESC LIMIT 1
        ) AS status_id
        FROM members_member m';

    public function __construct(private Persistence $persistence) {}

    public function membersWithStatusOn(string $day): array
    {
        return array_map(
            self::withStatusOf(...),
            $this->fetchAll(self::WITH_STATUS.' ORDER BY m.last_name, m.first_name, m.id', [$day]),
        );
    }

    public function memberOfUserWithStatusOn(string $userRef, string $day): ?array
    {
        $rows = $this->fetchAll(self::WITH_STATUS.' WHERE m.user_ref = ?', [$day, $userRef]);

        return [] === $rows ? null : self::withStatusOf($rows[0]);
    }

    public function member(string $id): ?Member
    {
        $rows = $this->fetchAll('SELECT id, first_name, last_name, user_ref FROM members_member WHERE id = ?', [$id]);

        return [] === $rows ? null : self::memberOf($rows[0]);
    }

    public function saveMember(Member $member, \DateTimeImmutable $createdAt): void
    {
        $this->executeStatement(
            'INSERT INTO members_member (id, first_name, last_name, created_at) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE first_name = VALUES(first_name), last_name = VALUES(last_name)',
            [$member->id, $member->firstName, $member->lastName, $createdAt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d H:i:s')],
        );
    }

    public function linkUser(string $memberId, ?string $userRef): void
    {
        $this->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$userRef, $memberId]);
    }

    public function deleteMember(string $id): void
    {
        $this->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
    }

    public function statusChanges(string $memberId): array
    {
        return array_map(
            static fn (array $row): StatusChange => new StatusChange(self::string($row, 'id'), self::string($row, 'status_id'), self::string($row, 'since')),
            $this->fetchAll('SELECT id, status_id, since FROM members_member_status WHERE member_id = ? ORDER BY since', [$memberId]),
        );
    }

    public function addStatusChange(string $memberId, StatusChange $change): void
    {
        $this->executeStatement('DELETE FROM members_member_status WHERE member_id = ? AND since = ?', [$memberId, $change->since]);
        $this->executeStatement(
            'INSERT INTO members_member_status (id, member_id, status_id, since) VALUES (?, ?, ?, ?)',
            [$change->id, $memberId, $change->statusId, $change->since],
        );
    }

    public function updateStatusChange(string $memberId, StatusChange $change): bool
    {
        $exists = [] !== $this->fetchAll('SELECT 1 FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $change->id]);
        if ($exists) {
            $this->executeStatement(
                'UPDATE members_member_status SET status_id = ?, since = ? WHERE member_id = ? AND id = ?',
                [$change->statusId, $change->since, $memberId, $change->id],
            );
        }

        return $exists;
    }

    public function hasStatusChangeOn(string $memberId, string $since, string $excludedChangeId): bool
    {
        return [] !== $this->fetchAll(
            'SELECT 1 FROM members_member_status WHERE member_id = ? AND since = ? AND id <> ? LIMIT 1',
            [$memberId, $since, $excludedChangeId],
        );
    }

    public function removeStatusChange(string $memberId, string $changeId): void
    {
        $this->executeStatement('DELETE FROM members_member_status WHERE member_id = ? AND id = ?', [$memberId, $changeId]);
    }

    public function statuses(): array
    {
        return array_map(self::statusOf(...), $this->fetchAll('SELECT * FROM members_status ORDER BY sort_order, display_name, id'));
    }

    public function status(string $id): ?MemberStatus
    {
        $rows = $this->fetchAll('SELECT * FROM members_status WHERE id = ?', [$id]);

        return [] === $rows ? null : self::statusOf($rows[0]);
    }

    public function saveStatus(MemberStatus $status): void
    {
        $this->executeStatement(
            'INSERT INTO members_status (id, display_name, sort_order, is_member) VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE display_name = VALUES(display_name), sort_order = VALUES(sort_order), is_member = VALUES(is_member)',
            [$status->id, $status->displayName, $status->sortOrder, $status->isMember ? 1 : 0],
        );
    }

    public function nextStatusSortOrder(): int
    {
        $rows = $this->fetchAll('SELECT COALESCE(MAX(sort_order) + 1, 0) AS next FROM members_status');

        return (int) self::string($rows[0], 'next');
    }

    public function reorderStatuses(array $ids): void
    {
        $others = array_values(array_diff(array_map(static fn (MemberStatus $status): string => $status->id, $this->statuses()), $ids));
        foreach ([...$ids, ...$others] as $position => $id) {
            $this->executeStatement('UPDATE members_status SET sort_order = ? WHERE id = ?', [$position, $id]);
        }
    }

    public function isStatusUsed(string $id): bool
    {
        return [] !== $this->fetchAll('SELECT 1 FROM members_member_status WHERE status_id = ? LIMIT 1', [$id]);
    }

    public function deleteStatus(string $id): void
    {
        $this->executeStatement('DELETE FROM members_status WHERE id = ?', [$id]);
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
        return new Member(self::string($row, 'id'), self::string($row, 'first_name'), self::string($row, 'last_name'), null === ($row['user_ref'] ?? null) ? null : self::string($row, 'user_ref'));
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

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 037): Features/Members is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database statement failed: SQLSTATE %s, error %d.', $affected->sqlState ?? 'unknown', $affected->errorCode));
        }

        return $affected;
    }

    /**
     * @param list<null|int|string> $parameters
     *
     * @return list<array<string, mixed>>
     */
    private function fetchAll(string $sql, array $parameters = []): array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            // Transitional (ADR 037): Features/Members is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database query failed: SQLSTATE %s, error %d.', $rows->sqlState ?? 'unknown', $rows->errorCode));
        }

        return $rows;
    }
}
