<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\DataAccess;

use Doctrine\DBAL\Connection;
use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Affiliations\Domain\Model\Affiliation;
use Kcms\Features\Affiliations\Domain\Ports\AffiliationStore;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\RefersToFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveOfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\ReplaceFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Affiliations feature, read and written with plain SQL.
 *
 * A failed statement is logged here, with the details the failures leave
 * out.
 */
final readonly class SqlAffiliationStore implements AffiliationStore
{
    /** MySQL and MariaDB: a row with the same unique key exists. */
    private const int DUPLICATE_KEY = 1062;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function ofMember(string $memberId): array|OfMemberFailure
    {
        $rows = $this->persistence->fetchAll('SELECT id, member_id, organization_id FROM affiliations_affiliation WHERE member_id = ?', [$memberId]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Affiliations of a member not read', ['failure' => $rows]);

            return OfMemberFailure::DatabaseFailed;
        }

        return array_map(self::affiliationOf(...), $rows);
    }

    #[\NoDiscard]
    public function replace(Affiliation $affiliation): ?ReplaceFailure
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error('Affiliation not saved', ['exception' => $e]);

            return ReplaceFailure::DatabaseFailed;
        }
        $isCommitted = false;

        try {
            $written = $this->persistence->executeStatement('DELETE FROM affiliations_affiliation WHERE id = ?', [$affiliation->id]);
            if (!$written instanceof ExecuteStatementFailure) {
                $written = $this->persistence->executeStatement(
                    'INSERT INTO affiliations_affiliation (id, member_id, organization_id) VALUES (?, ?, ?)',
                    [$affiliation->id, $affiliation->memberId, $affiliation->organizationId],
                );
            }
            if ($written instanceof ExecuteStatementFailure) {
                if (self::DUPLICATE_KEY === $written->errorCode) {
                    return ReplaceFailure::AlreadyAffiliated;
                }
                $this->logger->error('Affiliation not saved', ['failure' => $written]);

                return ReplaceFailure::DatabaseFailed;
            }
            $connection->commit();
            $isCommitted = true;

            return null;
        } catch (DbalException $e) {
            $this->logger->error('Affiliation not saved', ['exception' => $e]);

            return ReplaceFailure::DatabaseFailed;
        } finally {
            if (!$isCommitted) {
                $this->rollBack($connection);
            }
        }
    }

    #[\NoDiscard]
    public function removeOfMember(string $memberId): ?RemoveOfMemberFailure
    {
        // The foreign key deletes the steps.
        $removed = $this->persistence->executeStatement('DELETE FROM affiliations_affiliation WHERE member_id = ?', [$memberId]);
        if ($removed instanceof ExecuteStatementFailure) {
            $this->logger->error('Affiliations of a member not deleted', ['failure' => $removed]);

            return RemoveOfMemberFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $rows = $this->persistence->fetchAll('SELECT 1 FROM affiliations_affiliation WHERE organization_id = ? LIMIT 1', [$organizationId]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Affiliations with an organization not checked', ['failure' => $rows]);

            return RefersToFailure::DatabaseFailed;
        }

        return [] !== $rows;
    }

    private function rollBack(Connection $connection): void
    {
        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function affiliationOf(array $row): Affiliation
    {
        $id = $row['id'] ?? null;
        $memberId = $row['member_id'] ?? null;
        $organizationId = $row['organization_id'] ?? null;
        if (!is_string($id) || !is_string($memberId) || !is_string($organizationId)) {
            throw new Unrecoverable('the selected columns of affiliations_affiliation are strings: the query selects them and the schema declares them NOT NULL');
        }

        return new Affiliation($id, $memberId, $organizationId);
    }
}
