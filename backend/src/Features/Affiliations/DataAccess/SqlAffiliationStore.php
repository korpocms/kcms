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
use Kcms\Features\Affiliations\Domain\Model\ParseSemesterFailure;
use Kcms\Features\Affiliations\Domain\Model\ParseStepFailure;
use Kcms\Features\Affiliations\Domain\Model\Semester;
use Kcms\Features\Affiliations\Domain\Model\Step;
use Kcms\Features\Affiliations\Domain\Ports\AffiliationStore;
use Kcms\Features\Affiliations\Domain\Ports\OfMemberFailure;
use Kcms\Features\Affiliations\Domain\Ports\OfOrganizationFailure;
use Kcms\Features\Affiliations\Domain\Ports\RefersToFailure;
use Kcms\Features\Affiliations\Domain\Ports\RemoveFailure;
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
        return $this->affiliationsBy('member_id', $memberId);
    }

    #[\NoDiscard]
    public function ofOrganization(string $organizationId): array|OfOrganizationFailure
    {
        $affiliations = $this->affiliationsBy('organization_id', $organizationId);

        return match ($affiliations) {
            OfMemberFailure::DatabaseFailed => OfOrganizationFailure::DatabaseFailed,
            OfMemberFailure::CorruptRecord => OfOrganizationFailure::CorruptRecord,
            default => $affiliations,
        };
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
                    'INSERT INTO affiliations_affiliation (id, member_id, organization_id, ended_in) VALUES (?, ?, ?, ?)',
                    [$affiliation->id, $affiliation->memberId, $affiliation->organizationId, $affiliation->endedIn?->value],
                );
            }
            foreach ($affiliation->steps as $position => $step) {
                if (!$written instanceof ExecuteStatementFailure) {
                    $written = $this->persistence->executeStatement(
                        'INSERT INTO affiliations_step (affiliation_id, position, semester, title, note) VALUES (?, ?, ?, ?, ?)',
                        [$affiliation->id, $position, $step->semester->value, $step->title, $step->note],
                    );
                }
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
    public function remove(string $id): ?RemoveFailure
    {
        // The foreign key deletes the steps.
        $removed = $this->persistence->executeStatement('DELETE FROM affiliations_affiliation WHERE id = ?', [$id]);
        if ($removed instanceof ExecuteStatementFailure) {
            $this->logger->error('Affiliation not deleted', ['failure' => $removed]);

            return RemoveFailure::DatabaseFailed;
        }

        return null;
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

    /**
     * The affiliations whose column holds the ID, each with its steps, in
     * two queries.
     *
     * @param 'member_id'|'organization_id' $column
     *
     * @return list<Affiliation>|OfMemberFailure
     */
    #[\NoDiscard]
    private function affiliationsBy(string $column, string $id): array|OfMemberFailure
    {
        $rows = $this->persistence->fetchAll("SELECT id, member_id, organization_id, ended_in FROM affiliations_affiliation WHERE {$column} = ?", [$id]);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Affiliations not read', ['failure' => $rows, 'by' => $column]);

            return OfMemberFailure::DatabaseFailed;
        }
        $steps = $this->stepsBy($column, $id);
        if ($steps instanceof OfMemberFailure) {
            return $steps;
        }
        $affiliations = [];
        foreach ($rows as $row) {
            $affiliation = $this->affiliationOf($row, $steps);
            if ($affiliation instanceof OfMemberFailure) {
                return $affiliation;
            }
            $affiliations[] = $affiliation;
        }

        return $affiliations;
    }

    /**
     * The steps of those affiliations in one query, by the ID of the
     * affiliation.
     *
     * @param 'member_id'|'organization_id' $column
     *
     * @return array<string, list<Step>>|OfMemberFailure
     */
    #[\NoDiscard]
    private function stepsBy(string $column, string $id): array|OfMemberFailure
    {
        $rows = $this->persistence->fetchAll(
            "SELECT s.affiliation_id, s.semester, s.title, s.note FROM affiliations_step s
                JOIN affiliations_affiliation a ON a.id = s.affiliation_id
                WHERE a.{$column} = ? ORDER BY s.affiliation_id, s.position",
            [$id],
        );
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Steps of affiliations not read', ['failure' => $rows, 'by' => $column]);

            return OfMemberFailure::DatabaseFailed;
        }
        $steps = [];
        foreach ($rows as $row) {
            $affiliationId = $row['affiliation_id'] ?? null;
            $semester = $row['semester'] ?? null;
            $title = $row['title'] ?? null;
            $note = $row['note'] ?? null;
            if (!is_string($affiliationId) || !is_string($semester) || !is_string($title) || (null !== $note && !is_string($note))) {
                throw new Unrecoverable('the selected columns of affiliations_step are strings: the query selects them and the schema declares all but the note NOT NULL');
            }
            $step = Step::parse($semester, $title, $note);
            if ($step instanceof ParseStepFailure) {
                $this->logger->error('Step of an affiliation is corrupt', ['failure' => $step, 'affiliation' => $affiliationId]);

                return OfMemberFailure::CorruptRecord;
            }
            $steps[$affiliationId][] = $step;
        }

        return $steps;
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
     * @param array<string, mixed>      $row
     * @param array<string, list<Step>> $steps by the ID of the affiliation
     */
    #[\NoDiscard]
    private function affiliationOf(array $row, array $steps): Affiliation|OfMemberFailure
    {
        $id = $row['id'] ?? null;
        $memberId = $row['member_id'] ?? null;
        $organizationId = $row['organization_id'] ?? null;
        $endedIn = $row['ended_in'] ?? null;
        if (!is_string($id) || !is_string($memberId) || !is_string($organizationId) || (null !== $endedIn && !is_string($endedIn))) {
            throw new Unrecoverable('the selected columns of affiliations_affiliation are strings: the query selects them and the schema declares all but the end NOT NULL');
        }
        $end = null === $endedIn ? null : Semester::parse($endedIn);
        if ($end instanceof ParseSemesterFailure) {
            $this->logger->error('End of an affiliation is corrupt', ['failure' => $end, 'affiliation' => $id]);

            return OfMemberFailure::CorruptRecord;
        }

        return new Affiliation($id, $memberId, $organizationId, $steps[$id] ?? [], $end);
    }
}
