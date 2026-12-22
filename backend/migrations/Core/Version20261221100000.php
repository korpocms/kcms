<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Column;
use Doctrine\DBAL\Schema\ColumnEditor;
use Doctrine\DBAL\Schema\ForeignKeyConstraint;
use Doctrine\DBAL\Schema\ForeignKeyConstraint\ReferentialAction;
use Doctrine\DBAL\Schema\Index;
use Doctrine\DBAL\Schema\Index\IndexType;
use Doctrine\DBAL\Schema\PrimaryKeyConstraint;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\DBAL\Schema\Table;
use Doctrine\DBAL\Types\Exception\TypesException;
use Doctrine\DBAL\Types\Types;
use Doctrine\Migrations\AbstractMigration;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Random\RandomException;

/**
 * Creates the tables of the Access feature (ADR 027, ADR 030) and its two
 * built-in roles: Visitor, holding the permission to submit an
 * application, and Administrator, which holds every permission implicitly
 * and therefore stores none. Sessions and login attempts are expiring rows
 * (ADR 033).
 */
final class Version20261221100000 extends AbstractMigration
{
    private const array TABLE_OPTIONS = ['charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'engine' => 'InnoDB'];

    private const array TABLES = ['access_login_attempt', 'access_session', 'access_user_role', 'access_role_permission', 'access_role', 'access_user'];

    public function getDescription(): string
    {
        return 'Create the Access tables';
    }

    public function up(Schema $schema): void
    {
        $tables = [
            Table::editor()
                ->setUnquotedName('access_user')
                ->setColumns(
                    self::uuid('id'),
                    self::string('email', 254),
                    self::string('display_name', 100),
                    Column::editor()->setUnquotedName('password_hash')->setTypeName(Types::STRING)->setLength(255)->setNotNull(false)->create(),
                    Column::editor()->setUnquotedName('blocked')->setTypeName(Types::BOOLEAN)->create(),
                    self::time('created_at'),
                )
                ->setPrimaryKeyConstraint(self::primaryKey('id'))
                ->setIndexes(self::unique('access_user_email', 'email'))
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('access_role')
                ->setColumns(
                    self::uuid('id'),
                    self::string('name', 100),
                    Column::editor()->setUnquotedName('builtin')->setTypeName(Types::STRING)->setLength(16)->setNotNull(false)->create(),
                )
                ->setPrimaryKeyConstraint(self::primaryKey('id'))
                ->setIndexes(self::unique('access_role_builtin', 'builtin'))
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('access_role_permission')
                ->setColumns(self::uuid('role_id'), self::string('permission', 128))
                ->setPrimaryKeyConstraint(self::primaryKey('role_id', 'permission'))
                ->setForeignKeyConstraints(self::cascade('access_role_permission_role', 'role_id', 'access_role'))
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('access_user_role')
                ->setColumns(self::uuid('user_id'), self::uuid('role_id'))
                ->setPrimaryKeyConstraint(self::primaryKey('user_id', 'role_id'))
                ->setIndexes(Index::editor()->setUnquotedName('access_user_role_role')->setUnquotedColumnNames('role_id')->create())
                ->setForeignKeyConstraints(
                    self::cascade('access_user_role_user', 'user_id', 'access_user'),
                    self::cascade('access_user_role_role', 'role_id', 'access_role'),
                )
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('access_session')
                ->setColumns(
                    self::hash('token_hash'),
                    self::uuid('user_id'),
                    self::time('created_at'),
                    self::time('last_seen_at'),
                    self::time('expires_at'),
                )
                ->setPrimaryKeyConstraint(self::primaryKey('token_hash'))
                ->setIndexes(
                    Index::editor()->setUnquotedName('access_session_user')->setUnquotedColumnNames('user_id')->create(),
                    Index::editor()->setUnquotedName('access_session_expires_at')->setUnquotedColumnNames('expires_at')->create(),
                )
                ->setForeignKeyConstraints(self::cascade('access_session_user', 'user_id', 'access_user'))
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
            Table::editor()
                ->setUnquotedName('access_login_attempt')
                ->setColumns(
                    Column::editor()->setUnquotedName('id')->setTypeName(Types::BIGINT)->setUnsigned(true)->setAutoincrement(true)->create(),
                    self::string('kind', 16),
                    self::hash('subject_hash'),
                    self::time('failed_at'),
                    self::time('expires_at'),
                )
                ->setPrimaryKeyConstraint(self::primaryKey('id'))
                ->setIndexes(
                    Index::editor()->setUnquotedName('access_login_attempt_subject')->setUnquotedColumnNames('kind', 'subject_hash')->create(),
                    Index::editor()->setUnquotedName('access_login_attempt_expires_at')->setUnquotedColumnNames('expires_at')->create(),
                )
                ->setOptions(self::TABLE_OPTIONS)
                ->create(),
        ];

        foreach ($this->platform->getCreateTablesSQL($tables) as $sql) {
            $this->addSql($sql);
        }

        $visitor = self::newUuid();
        $administrator = self::newUuid();
        if (null === $visitor || null === $administrator) {
            $this->abortIf(true, 'The system provides no random bytes for the IDs of the built-in roles.');

            return;
        }
        $this->addSql('INSERT INTO access_role (id, name, builtin) VALUES (?, ?, ?)', [$visitor, 'Visitor', 'visitor']);
        $this->addSql('INSERT INTO access_role (id, name, builtin) VALUES (?, ?, ?)', [$administrator, 'Administrator', 'administrator']);
        $this->addSql('INSERT INTO access_role_permission (role_id, permission) VALUES (?, ?)', [$visitor, 'access.applications.submit']);
    }

    public function down(Schema $schema): void
    {
        foreach (self::TABLES as $table) {
            $this->addSql($this->platform->getDropTableSQL($table));
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }

    /**
     * @param non-empty-string $name
     */
    private static function uuid(string $name): Column
    {
        return self::create(Column::editor()->setUnquotedName($name)->setTypeName(Types::STRING)->setLength(36)->setFixed(true));
    }

    /**
     * @param non-empty-string $name
     */
    private static function hash(string $name): Column
    {
        return self::create(Column::editor()->setUnquotedName($name)->setTypeName(Types::STRING)->setLength(64)->setFixed(true));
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
    private static function time(string $name): Column
    {
        return self::create(Column::editor()->setUnquotedName($name)->setTypeName(Types::DATETIME_IMMUTABLE));
    }

    /**
     * @param non-empty-string $column
     * @param non-empty-string ...$columns
     */
    private static function primaryKey(string $column, string ...$columns): PrimaryKeyConstraint
    {
        return PrimaryKeyConstraint::editor()->setUnquotedColumnNames($column, ...$columns)->create();
    }

    /**
     * @param non-empty-string $name
     * @param non-empty-string $column
     */
    private static function unique(string $name, string $column): Index
    {
        return Index::editor()->setUnquotedName($name)->setType(IndexType::UNIQUE)->setUnquotedColumnNames($column)->create();
    }

    /**
     * @param non-empty-string $name
     * @param non-empty-string $column
     * @param non-empty-string $referencedTable
     */
    private static function cascade(string $name, string $column, string $referencedTable): ForeignKeyConstraint
    {
        return ForeignKeyConstraint::editor()
            ->setUnquotedName($name)
            ->setUnquotedReferencingColumnNames($column)
            ->setUnquotedReferencedTableName($referencedTable)
            ->setUnquotedReferencedColumnNames('id')
            ->setOnDeleteAction(ReferentialAction::CASCADE)
            ->create()
        ;
    }

    /**
     * A random UUID (version 4), as the Access feature creates them, or
     * null if the system provides no random bytes.
     */
    private static function newUuid(): ?string
    {
        try {
            $bytes = random_bytes(16);
        } catch (RandomException) {
            return null;
        }
        $bytes[6] = chr((ord($bytes[6]) & 0x0F) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3F) | 0x80);

        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($bytes), 4));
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
