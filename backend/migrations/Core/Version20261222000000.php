<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Column;
use Doctrine\DBAL\Schema\ColumnEditor;
use Doctrine\DBAL\Schema\Index;
use Doctrine\DBAL\Schema\Index\IndexType;
use Doctrine\DBAL\Schema\PrimaryKeyConstraint;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Schema\Table;
use Doctrine\DBAL\Types\Exception\TypesException;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;
use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Creates the repository sources and the update runs of the Packages
 * feature (ADR 015, ADR 016, ADR 018). A source keeps the root key the
 * installation trusts and the highest sequence and key version it has
 * accepted, which never go back. An update keeps its step and progress,
 * so it continues across scheduler runs.
 */
final class Version20261222000000 extends AbstractMigration
{
    private const array TABLE_OPTIONS = ['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB'];

    public function getDescription(): string
    {
        return 'Create the repository sources and update runs';
    }

    public function up(Schema $schema): void
    {
        $tables = [
            Table::editor()
                ->setUnquotedName('packages_source')
                ->setColumns(
                    self::string('id', 36),
                    self::string('url', 1024),
                    self::string('repository', 255),
                    self::string('root_public_key', 64),
                    Column::editor()->setUnquotedName('official')->setTypeName(Types::BOOLEAN)->create(),
                    self::integer('highest_sequence'),
                    self::integer('highest_key_version'),
                    Column::editor()->setUnquotedName('checked_at')->setTypeName(Types::DATETIME_IMMUTABLE)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('last_error')->setTypeName(Types::STRING)->setLength(255)->setNotNull(false)->create(),
                )
                ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('id')->create())
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('packages_update')
                ->setColumns(
                    self::string('id', 36),
                    self::string('package_id', 32),
                    self::string('package_type', 16),
                    self::string('from_version', 64),
                    self::string('to_version', 64),
                    self::string('source_id', 36),
                    Column::editor()->setUnquotedName('entry')->setTypeName(Types::JSON)->create(),
                    self::string('status', 16),
                    self::string('step', 16),
                    self::integer('attempts'),
                    Column::editor()->setUnquotedName('last_error')->setTypeName(Types::STRING)->setLength(1024)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('progress')->setTypeName(Types::JSON)->create(),
                    Column::editor()->setUnquotedName('step_started_at')->setTypeName(Types::DATETIME_IMMUTABLE)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('retry_at')->setTypeName(Types::DATETIME_IMMUTABLE)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('created_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                    Column::editor()->setUnquotedName('updated_at')->setTypeName(Types::DATETIME_IMMUTABLE)->create(),
                )
                ->setPrimaryKeyConstraint(PrimaryKeyConstraint::editor()->setUnquotedColumnNames('id')->create())
                ->setIndexes(
                    Index::editor()->setUnquotedName('packages_update_version')->setType(IndexType::UNIQUE)->setUnquotedColumnNames('package_id', 'to_version')->create(),
                    Index::editor()->setUnquotedName('packages_update_status')->setUnquotedColumnNames('status')->create(),
                )
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
        ];

        foreach ($this->platform->getCreateTablesSQL($tables) as $sql) {
            $this->addSql($sql);
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql($this->platform->getDropTableSQL('packages_update'));
        $this->addSql($this->platform->getDropTableSQL('packages_source'));
    }

    public function isTransactional(): bool
    {
        return false;
    }

    /**
     * @param non-empty-string $name
     */
    private static function string(string $name, int $length): Column
    {
        return self::create(Column::editor()->setUnquotedName($name)->setTypeName(Types::STRING)->setLength($length));
    }

    /**
     * @param non-empty-string $name
     */
    private static function integer(string $name): Column
    {
        return self::create(Column::editor()->setUnquotedName($name)->setTypeName(Types::INTEGER)->setUnsigned(true));
    }

    private static function create(ColumnEditor $column): Column
    {
        try {
            return $column->create();
        } catch (TypesException $e) {
            throw new Unrecoverable('every column of the migration has a name and a type', $e);
        }
    }
}
