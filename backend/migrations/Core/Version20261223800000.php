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
 * Creates the send log of the core Mail module (ADR 031): one row per
 * send, without the body. Its rows expire (ADR 033).
 */
final class Version20261223800000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the mail send log';
    }

    public function up(Schema $schema): void
    {
        $table = Table::editor()
            ->setUnquotedName('core_mail_send_log')
            ->setColumns(
                Column::editor()->setUnquotedName('id')->setTypeName(Types::BIGINT)->setUnsigned(true)->setAutoincrement(true)->create(),
                Column::editor()->setUnquotedName('sent_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                Column::editor()->setUnquotedName('feature')->setTypeName(Types::STRING)->setLength(64)->create(),
                Column::editor()->setUnquotedName('subject')->setTypeName(Types::STRING)->setLength(255)->create(),
                Column::editor()->setUnquotedName('recipients')->setTypeName(Types::JSON)->create(),
                Column::editor()->setUnquotedName('outcome')->setTypeName(Types::STRING)->setLength(16)->create(),
                Column::editor()->setUnquotedName('error')->setTypeName(Types::STRING)->setLength(255)->setNotNull(false)->create(),
                Column::editor()->setUnquotedName('expires_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
            )
            ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('id')->create())
            ->setIndexes(
                Index::editor()->setUnquotedName('core_mail_send_log_sent_at')->setUnquotedColumnNames('sent_at')->create(),
                Index::editor()->setUnquotedName('core_mail_send_log_expires_at')->setUnquotedColumnNames('expires_at')->create(),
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
        $this->addSql($this->platform->getDropTableSQL('core_mail_send_log'));
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
