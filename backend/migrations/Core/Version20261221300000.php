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
 * Creates the registry of installed packages of the Packages feature
 * (ADR 013, ADR 014): each plugin with its version, the source it is bound
 * to, its lifecycle state, and its directory. A plugin without a source is
 * a directory linked in the development release.
 */
final class Version20261221300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the package registry';
    }

    public function up(Schema $schema): void
    {
        $table = Table::editor()
            ->setUnquotedName('packages_installed')
            ->setColumns(
                Column::editor()->setUnquotedName('id')->setTypeName(Types::STRING)->setLength(32)->create(),
                Column::editor()->setUnquotedName('type')->setTypeName(Types::STRING)->setLength(16)->create(),
                Column::editor()->setUnquotedName('version')->setTypeName(Types::STRING)->setLength(64)->create(),
                Column::editor()->setUnquotedName('source_id')->setTypeName(Types::STRING)->setLength(36)->setNotNull(false)->create(),
                Column::editor()->setUnquotedName('state')->setTypeName(Types::STRING)->setLength(16)->create(),
                Column::editor()->setUnquotedName('path')->setTypeName(Types::STRING)->setLength(1024)->create(),
                Column::editor()->setUnquotedName('installed_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                Column::editor()->setUnquotedName('failed_reason')->setTypeName(Types::STRING)->setLength(255)->setNotNull(false)->create(),
            )
            ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('id')->create())
            ->setOptions(['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB'])
            ->create()
        ;

        foreach ($this->platform->getCreateTableSQL($table) as $sql) {
            $this->addSql($sql);
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql($this->platform->getDropTableSQL('packages_installed'));
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
