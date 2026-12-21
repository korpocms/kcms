<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\DataAccess;

use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Kartellverband\Domain\Model\KvMembership;
use Kcms\Features\Kartellverband\Domain\Ports\DeleteMembershipFailure;
use Kcms\Features\Kartellverband\Domain\Ports\KvMembershipStore;
use Kcms\Features\Kartellverband\Domain\Ports\MembershipByNumberFailure;
use Kcms\Features\Kartellverband\Domain\Ports\MembershipOfMemberFailure;
use Kcms\Features\Kartellverband\Domain\Ports\SaveMembershipFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of kartellverband_member, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 */
final readonly class SqlKvMembershipStore implements KvMembershipStore
{
    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function ofMember(string $memberRef): KvMembership|MembershipOfMemberFailure
    {
        $rows = $this->fetchAll('KV number of a member not read', 'SELECT member_ref, kv_number FROM kartellverband_member WHERE member_ref = ?', $memberRef);

        return match (true) {
            null === $rows => MembershipOfMemberFailure::DatabaseFailed,
            [] === $rows => MembershipOfMemberFailure::NotFound,
            default => self::membershipOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function byNumber(string $kvNumber): KvMembership|MembershipByNumberFailure
    {
        $rows = $this->fetchAll('Holder of a KV number not read', 'SELECT member_ref, kv_number FROM kartellverband_member WHERE kv_number = ?', $kvNumber);

        return match (true) {
            null === $rows => MembershipByNumberFailure::DatabaseFailed,
            [] === $rows => MembershipByNumberFailure::NotFound,
            default => self::membershipOf($rows[0]),
        };
    }

    #[\NoDiscard]
    public function save(KvMembership $membership): ?SaveMembershipFailure
    {
        return $this->execute(
            'KV number not saved',
            'INSERT INTO kartellverband_member (member_ref, kv_number) VALUES (?, ?)
            ON DUPLICATE KEY UPDATE kv_number = VALUES(kv_number)',
            [$membership->memberRef, $membership->kvNumber],
        ) ? null : SaveMembershipFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function delete(string $memberRef): ?DeleteMembershipFailure
    {
        return $this->execute('KV number not removed', 'DELETE FROM kartellverband_member WHERE member_ref = ?', [$memberRef])
            ? null
            : DeleteMembershipFailure::DatabaseFailed;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function membershipOf(array $row): KvMembership
    {
        $memberRef = $row['member_ref'] ?? null;
        $kvNumber = $row['kv_number'] ?? null;
        if (!is_string($memberRef) || !is_string($kvNumber)) {
            throw new Unrecoverable('the columns of kartellverband_member are strings: the query selects them and the schema declares them NOT NULL');
        }

        return new KvMembership($memberRef, $kvNumber);
    }

    /**
     * @param string                $action     what failed, for the log, such as "KV number not saved"
     * @param list<null|int|string> $parameters
     *
     * @return bool false if the statement failed, which is logged
     */
    private function execute(string $action, string $sql, array $parameters): bool
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error($action, ['failure' => $affected]);

            return false;
        }

        return true;
    }

    /**
     * @param string $action what failed, for the log, such as "KV number of a member not read"
     *
     * @return null|list<array<string, mixed>> null if the query failed, which is logged
     */
    private function fetchAll(string $action, string $sql, string $parameter): ?array
    {
        $rows = $this->persistence->fetchAll($sql, [$parameter]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error($action, ['failure' => $rows]);

            return null;
        }

        return $rows;
    }
}
