<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Files feature, the Dateiablage (PRD 009,
 * ADR 040), and its settings row with an activity retention of 12 months.
 *
 * A node is a directory or a file; one without a parent is a root. Names
 * are unique per directory without regard to letter case: name_key holds
 * the lower-cased NFC name and is compared byte for byte, so "Bär" and
 * "Bar" differ. Roots share the generated parent_key '' instead of a
 * null parent, because a unique index treats every null as distinct.
 * The node IDs are VARCHAR, not CHAR like other IDs: MariaDB refuses a
 * generated column over a CHAR column, whose value depends on the SQL
 * mode PAD_CHAR_TO_FULL_LENGTH.
 * parent_id has no ON DELETE CASCADE, because InnoDB stops cascading
 * after 15 levels; the store deletes deepest first. A grant names a group
 * of another feature, so group_ref has no foreign key (ADR 036); it is as
 * long as every other group reference (ADR 036). user_ref and created_by,
 * updated_by name accounts of the Access feature, also without a foreign
 * key (ADR 001).
 */
final class Version20261225400000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Files tables';
    }

    public function up(Schema $schema): void
    {
        // MariaDB and MySQL both accept GENERATED ALWAYS AS (...) STORED,
        // a unique index on it, and RESTRICT on the column it derives from.
        $this->addSql('CREATE TABLE files_node (
            id VARCHAR(36) NOT NULL,
            parent_id VARCHAR(36) DEFAULT NULL,
            parent_key VARCHAR(36) GENERATED ALWAYS AS (COALESCE(parent_id, \'\')) STORED,
            kind ENUM(\'directory\', \'file\') NOT NULL,
            name VARCHAR(255) NOT NULL,
            name_key VARCHAR(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
            media_type VARCHAR(127) DEFAULT NULL,
            size BIGINT UNSIGNED DEFAULT NULL,
            created_by CHAR(36) NOT NULL,
            created_at DATETIME NOT NULL,
            updated_by CHAR(36) NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX files_node_name (parent_key, name_key),
            INDEX files_node_parent (parent_id),
            CONSTRAINT files_node_parent FOREIGN KEY (parent_id) REFERENCES files_node (id) ON DELETE RESTRICT,
            CONSTRAINT files_node_file_data CHECK ((kind = \'file\') = (media_type IS NOT NULL) AND (kind = \'file\') = (size IS NOT NULL))
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE files_grant (
            directory_id VARCHAR(36) NOT NULL,
            group_ref VARCHAR(160) NOT NULL,
            level ENUM(\'read\', \'write\') NOT NULL,
            PRIMARY KEY (directory_id, group_ref),
            INDEX files_grant_group (group_ref),
            CONSTRAINT files_grant_directory FOREIGN KEY (directory_id) REFERENCES files_node (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE files_activity (
            id CHAR(36) NOT NULL,
            occurred_at DATETIME NOT NULL,
            user_ref CHAR(36) DEFAULT NULL,
            action ENUM(\'delete\', \'replace\', \'move\', \'grants\', \'revoke\') NOT NULL,
            path TEXT NOT NULL,
            detail JSON NOT NULL,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            INDEX files_activity_occurred (occurred_at),
            INDEX files_activity_expires_at (expires_at)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE files_settings (
            id TINYINT UNSIGNED NOT NULL,
            activity_retention_months SMALLINT NOT NULL,
            PRIMARY KEY (id),
            CONSTRAINT files_settings_single_row CHECK (id = 1)
        ) '.self::OPTIONS);
        $this->addSql('INSERT INTO files_settings (id, activity_retention_months) VALUES (1, 12)');
    }

    public function down(Schema $schema): void
    {
        foreach (['files_settings', 'files_activity', 'files_grant', 'files_node'] as $table) {
            $this->addSql('DROP TABLE '.$table);
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
