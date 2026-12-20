<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Column;
use Doctrine\DBAL\Schema\Index;
use Doctrine\DBAL\Schema\PrimaryKeyConstraint;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Schema\Table;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the log table of ADR 035.
 */
final class Version20261221000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the log table';
    }

    public function up(Schema $schema): void
    {
        $table = Table::editor()
            ->setUnquotedName('core_log')
            ->setColumns(
                Column::editor()->setUnquotedName('id')->setTypeName(Types::BIGINT)->setUnsigned(true)->setAutoincrement(true)->create(),
                Column::editor()->setUnquotedName('time')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                Column::editor()->setUnquotedName('level')->setTypeName(Types::STRING)->setLength(9)->create(),
                Column::editor()->setUnquotedName('channel')->setTypeName(Types::STRING)->setLength(64)->create(),
                Column::editor()->setUnquotedName('message')->setTypeName(Types::STRING)->setLength(255)->create(),
                Column::editor()->setUnquotedName('context')->setTypeName(Types::JSON)->create(),
                Column::editor()->setUnquotedName('event')->setTypeName(Types::STRING)->setLength(64)->setNotNull(false)->create(),
                Column::editor()->setUnquotedName('params')->setTypeName(Types::JSON)->setNotNull(false)->create(),
                Column::editor()->setUnquotedName('actor')->setTypeName(Types::STRING)->setLength(36)->setNotNull(false)->create(),
                Column::editor()->setUnquotedName('correlation')->setTypeName(Types::STRING)->setLength(32)->setFixed(true)->create(),
                Column::editor()->setUnquotedName('expires_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
            )
            ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('id')->create())
            ->setIndexes(
                Index::editor()->setUnquotedName('core_log_time')->setUnquotedColumnNames('time')->create(),
                Index::editor()->setUnquotedName('core_log_event')->setUnquotedColumnNames('event')->create(),
                Index::editor()->setUnquotedName('core_log_actor')->setUnquotedColumnNames('actor')->create(),
                Index::editor()->setUnquotedName('core_log_correlation')->setUnquotedColumnNames('correlation')->create(),
                Index::editor()->setUnquotedName('core_log_expires_at')->setUnquotedColumnNames('expires_at')->create(),
            )
            ->setOptions(['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB'])
            ->create()
        ;

        foreach ($this->platform->getCreateTableSQL($table) as $sql) {
            $this->addSql($sql);
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql($this->platform->getDropTableSQL('core_log'));
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
