<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Column;
use Doctrine\DBAL\Schema\PrimaryKeyConstraint;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Schema\Table;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Scheduler core module (ADR 033): the state of
 * each job and the lock that allows one runner at a time, with its one
 * row.
 */
final class Version20261221200000 extends AbstractMigration
{
    private const array TABLE_OPTIONS = ['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB'];

    public function getDescription(): string
    {
        return 'Create the scheduler tables';
    }

    public function up(Schema $schema): void
    {
        $tables = [
            Table::editor()
                ->setUnquotedName('core_scheduler_job')
                ->setColumns(
                    Column::editor()->setUnquotedName('job_id')->setTypeName(Types::STRING)->setLength(128)->create(),
                    Column::editor()->setUnquotedName('next_run_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                    Column::editor()->setUnquotedName('last_run_at')->setTypeName(Types::DATETIME_IMMUTABLE)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('failures')->setTypeName(Types::INTEGER)->setUnsigned(true)->create(),
                )
                ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('job_id')->create())
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('core_scheduler_lock')
                ->setColumns(
                    Column::editor()->setUnquotedName('name')->setTypeName(Types::STRING)->setLength(32)->create(),
                    Column::editor()->setUnquotedName('token')->setTypeName(Types::STRING)->setLength(32)->setFixed(true)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('expires_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                )
                ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('name')->create())
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
        ];

        foreach ($this->platform->getCreateTablesSQL($tables) as $sql) {
            $this->addSql($sql);
        }
        $this->addSql('INSERT INTO core_scheduler_lock (name, token, expires_at) VALUES (?, NULL, ?)', ['runner', '1970-01-01 00:00:00']);
    }

    public function down(Schema $schema): void
    {
        $this->addSql($this->platform->getDropTableSQL('core_scheduler_lock'));
        $this->addSql($this->platform->getDropTableSQL('core_scheduler_job'));
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
