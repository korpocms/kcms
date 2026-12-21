<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Kartellverband\Domain\Model\KvMembership;
use Kcms\Features\Kartellverband\Domain\Ports\KvMembershipStore;

/**
 * The rows of kartellverband_member, read and written with plain SQL.
 */
final readonly class SqlKvMembershipStore implements KvMembershipStore
{
    public function __construct(private Persistence $persistence) {}

    public function ofMember(string $memberRef): ?KvMembership
    {
        return $this->first('SELECT member_ref, kv_number FROM kartellverband_member WHERE member_ref = ?', $memberRef);
    }

    public function byNumber(string $kvNumber): ?KvMembership
    {
        return $this->first('SELECT member_ref, kv_number FROM kartellverband_member WHERE kv_number = ?', $kvNumber);
    }

    public function save(KvMembership $membership): void
    {
        $this->executeStatement(
            'INSERT INTO kartellverband_member (member_ref, kv_number) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE kv_number = VALUES(kv_number)',
            [$membership->memberRef, $membership->kvNumber],
        );
    }

    public function delete(string $memberRef): void
    {
        $this->executeStatement('DELETE FROM kartellverband_member WHERE member_ref = ?', [$memberRef]);
    }

    private function first(string $sql, string $parameter): ?KvMembership
    {
        $row = $this->fetchAll($sql, [$parameter])[0] ?? null;
        if (null === $row) {
            return null;
        }
        $memberRef = $row['member_ref'] ?? null;
        $kvNumber = $row['kv_number'] ?? null;

        return is_string($memberRef) && is_string($kvNumber)
            ? new KvMembership($memberRef, $kvNumber)
            : throw new \UnexpectedValueException('Invalid row in kartellverband_member.');
    }

    /**
     * @param list<null|int|string> $parameters
     */
    private function executeStatement(string $sql, array $parameters = []): int
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            // Transitional (ADR 037): Features/Kartellverband is migrated in a later slice.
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
            // Transitional (ADR 037): Features/Kartellverband is migrated in a later slice.
            throw new \RuntimeException(sprintf('Database query failed: SQLSTATE %s, error %d.', $rows->sqlState ?? 'unknown', $rows->errorCode));
        }

        return $rows;
    }
}
