<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\DistributionLists\Domain\Model\DistributionList;
use Kcms\Features\DistributionLists\Domain\Model\Rule;
use Kcms\Features\DistributionLists\Domain\Model\RuleSubject;
use Kcms\Features\DistributionLists\Domain\Model\Snapshot;
use Kcms\Features\DistributionLists\Domain\Model\SubjectKind;
use Kcms\Features\DistributionLists\Domain\Model\SubjectRule;
use Kcms\Features\DistributionLists\Domain\Ports\DeleteListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetMemberFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ForgetSubjectFailure;
use Kcms\Features\DistributionLists\Domain\Ports\ListStore;
use Kcms\Features\DistributionLists\Domain\Ports\SaveChoiceFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveEntryFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SaveListFailure;
use Kcms\Features\DistributionLists\Domain\Ports\SnapshotFailure;
use Psr\Log\LoggerInterface;

/**
 * The rows of the distribution_list tables, read and written with plain
 * SQL. A failed statement is logged here, with the details the failures
 * leave out.
 */
final readonly class SqlListStore implements ListStore
{
    /** MySQL and MariaDB: a unique key already holds the value. */
    private const int DUPLICATE_KEY = 1062;

    /** MySQL and MariaDB: no row has the ID a foreign key names. */
    private const int NO_REFERENCED_ROW = 1452;

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function snapshot(): Snapshot|SnapshotFailure
    {
        $lists = $this->rows('SELECT id, name, description, hidden FROM distribution_list ORDER BY name, id');
        $rules = $this->rows('SELECT list_id, subject_kind, subject_ref, rule FROM distribution_list_rule ORDER BY list_id, subject_kind, subject_ref');
        $choices = $this->rows('SELECT list_id, member_ref, on_list FROM distribution_list_choice');
        $entries = $this->rows('SELECT list_id, member_ref FROM distribution_list_entry');
        if (null === $lists || null === $rules || null === $choices || null === $entries) {
            return SnapshotFailure::DatabaseFailed;
        }
        $rulesByList = [];
        foreach ($rules as $row) {
            $kind = SubjectKind::tryFrom(self::string($row, 'subject_kind'));
            $rule = Rule::tryFrom(self::string($row, 'rule'));
            if (null === $kind || null === $rule) {
                $this->logger->error('Rule of a Verteiler corrupt', ['list' => self::string($row, 'list_id')]);

                return SnapshotFailure::DatabaseFailed;
            }
            $rulesByList[self::string($row, 'list_id')][] = new SubjectRule(new RuleSubject($kind, self::string($row, 'subject_ref')), $rule);
        }
        $choicesByList = [];
        foreach ($choices as $row) {
            $choicesByList[self::string($row, 'list_id')][self::string($row, 'member_ref')] = self::bool($row, 'on_list');
        }
        $entriesByList = [];
        foreach ($entries as $row) {
            $entriesByList[self::string($row, 'list_id')][self::string($row, 'member_ref')] = true;
        }

        return new Snapshot(
            array_map(static fn (array $row): DistributionList => new DistributionList(
                self::string($row, 'id'),
                self::string($row, 'name'),
                isset($row['description']) ? self::string($row, 'description') : null,
                self::bool($row, 'hidden'),
                $rulesByList[self::string($row, 'id')] ?? [],
            ), $lists),
            $choicesByList,
            $entriesByList,
        );
    }

    #[\NoDiscard]
    public function save(DistributionList $list, bool $isNew): ?SaveListFailure
    {
        $connection = $this->persistence->connection();
        $isCommitted = false;

        try {
            $connection->beginTransaction();
            $failure = $this->write($list, $isNew);
            if (null === $failure) {
                $connection->commit();
                $isCommitted = true;

                return null;
            }
            if (self::DUPLICATE_KEY === $failure->errorCode) {
                return SaveListFailure::NameTaken;
            }
            $this->logger->error('Verteiler not saved', ['failure' => $failure, 'list' => $list->id]);

            return SaveListFailure::DatabaseFailed;
        } catch (DbalException $e) {
            $this->logger->error('Verteiler not saved', ['exception' => $e, 'list' => $list->id]);

            return SaveListFailure::DatabaseFailed;
        } finally {
            if (!$isCommitted) {
                $this->rollBack();
            }
        }
    }

    #[\NoDiscard]
    public function delete(string $listId): ?DeleteListFailure
    {
        // Rules, choices, and entries go with the list by their foreign keys.
        $deleted = $this->persistence->executeStatement('DELETE FROM distribution_list WHERE id = ?', [$listId]);
        if ($deleted instanceof ExecuteStatementFailure) {
            $this->logger->error('Verteiler not deleted', ['failure' => $deleted, 'list' => $listId]);

            return DeleteListFailure::DatabaseFailed;
        }

        return 0 === $deleted ? DeleteListFailure::UnknownList : null;
    }

    #[\NoDiscard]
    public function forgetSubject(RuleSubject $subject): ?ForgetSubjectFailure
    {
        $deleted = $this->persistence->executeStatement('DELETE FROM distribution_list_rule WHERE subject_kind = ? AND subject_ref = ?', [$subject->kind->value, $subject->ref]);
        if ($deleted instanceof ExecuteStatementFailure) {
            $this->logger->error('Rules of the Verteiler not removed', ['failure' => $deleted, 'kind' => $subject->kind->value, 'subject' => $subject->ref]);

            return ForgetSubjectFailure::DatabaseFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function saveChoice(string $listId, string $memberRef, bool $onList): ?SaveChoiceFailure
    {
        // One statement, so two requests at once cannot both insert the row.
        $failure = $this->execute(
            'INSERT INTO distribution_list_choice (list_id, member_ref, on_list) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE on_list = ?',
            [$listId, $memberRef, (int) $onList, (int) $onList],
        );
        if (null === $failure) {
            return null;
        }
        if (self::NO_REFERENCED_ROW === $failure->errorCode) {
            return SaveChoiceFailure::UnknownList;
        }
        $this->logger->error('Choice of a member not saved', ['failure' => $failure, 'list' => $listId, 'member' => $memberRef]);

        return SaveChoiceFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function saveEntry(string $listId, string $memberRef, bool $isEntered): ?SaveEntryFailure
    {
        // Adding someone again keeps the row, so two requests at once both succeed.
        $failure = $this->execute(
            $isEntered
                ? 'INSERT INTO distribution_list_entry (list_id, member_ref) VALUES (?, ?) ON DUPLICATE KEY UPDATE member_ref = member_ref'
                : 'DELETE FROM distribution_list_entry WHERE list_id = ? AND member_ref = ?',
            [$listId, $memberRef],
        );
        if (null === $failure) {
            return null;
        }
        if (self::NO_REFERENCED_ROW === $failure->errorCode) {
            return SaveEntryFailure::UnknownList;
        }
        $this->logger->error('Member added by hand not saved', ['failure' => $failure, 'list' => $listId, 'member' => $memberRef]);

        return SaveEntryFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        $failure = $this->execute('DELETE FROM distribution_list_choice WHERE member_ref = ?', [$memberRef])
            ?? $this->execute('DELETE FROM distribution_list_entry WHERE member_ref = ?', [$memberRef]);
        if (null === $failure) {
            return null;
        }
        $this->logger->error('Member not removed from the Verteiler', ['failure' => $failure, 'member' => $memberRef]);

        return ForgetMemberFailure::DatabaseFailed;
    }

    /**
     * Writes the row and replaces the rules; the caller runs it in a
     * transaction.
     */
    #[\NoDiscard]
    private function write(DistributionList $list, bool $isNew): ?ExecuteStatementFailure
    {
        $failure = $this->execute(
            $isNew
                ? 'INSERT INTO distribution_list (name, description, hidden, id) VALUES (?, ?, ?, ?)'
                : 'UPDATE distribution_list SET name = ?, description = ?, hidden = ? WHERE id = ?',
            [$list->name, $list->description, (int) $list->hidden, $list->id],
        );
        $failure ??= $this->execute('DELETE FROM distribution_list_rule WHERE list_id = ?', [$list->id]);
        foreach ($list->rules as $rule) {
            $failure ??= $this->execute(
                'INSERT INTO distribution_list_rule (list_id, subject_kind, subject_ref, rule) VALUES (?, ?, ?, ?)',
                [$list->id, $rule->subject->kind->value, $rule->subject->ref, $rule->rule->value],
            );
        }

        return $failure;
    }

    private function rollBack(): void
    {
        $connection = $this->persistence->connection();
        if (!$connection->isTransactionActive()) {
            return;
        }

        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }

    /**
     * The rows of the query, or null if it failed, which is logged.
     *
     * @return null|list<array<string, mixed>>
     */
    private function rows(string $sql): ?array
    {
        $rows = $this->persistence->fetchAll($sql);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error('Verteiler not read', ['failure' => $rows]);

            return null;
        }

        return $rows;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_string($value)) {
            throw new Unrecoverable("the column {$column} is a string: the query selects it and the schema declares it so");
        }

        return $value;
    }

    /**
     * @param array<string, mixed> $row
     */
    private static function bool(array $row, string $column): bool
    {
        $value = $row[$column] ?? null;
        if (!is_numeric($value)) {
            throw new Unrecoverable("the column {$column} is a TINYINT: the query selects it and the schema declares it so");
        }

        return 0 !== (int) $value;
    }

    /**
     * @param list<null|int|string> $parameters
     */
    #[\NoDiscard]
    private function execute(string $sql, array $parameters): ?ExecuteStatementFailure
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);

        return $affected instanceof ExecuteStatementFailure ? $affected : null;
    }
}
