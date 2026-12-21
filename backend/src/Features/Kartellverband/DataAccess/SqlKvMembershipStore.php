<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\DataAccess;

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
        $this->persistence->executeStatement(
            'INSERT INTO kartellverband_member (member_ref, kv_number) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE kv_number = VALUES(kv_number)',
            [$membership->memberRef, $membership->kvNumber],
        );
    }

    public function delete(string $memberRef): void
    {
        $this->persistence->executeStatement('DELETE FROM kartellverband_member WHERE member_ref = ?', [$memberRef]);
    }

    private function first(string $sql, string $parameter): ?KvMembership
    {
        $row = $this->persistence->fetchAll($sql, [$parameter])[0] ?? null;
        if (null === $row) {
            return null;
        }
        $memberRef = $row['member_ref'] ?? null;
        $kvNumber = $row['kv_number'] ?? null;

        return is_string($memberRef) && is_string($kvNumber)
            ? new KvMembership($memberRef, $kvNumber)
            : throw new \UnexpectedValueException('Invalid row in kartellverband_member.');
    }
}
