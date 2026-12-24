<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the Photos feature (ADR 048): one row per photo,
 * with the event it belongs to as a reference without a foreign key,
 * because features share no tables. Its files lie in persistent storage
 * under the photo's ID.
 */
final class Version20261226300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the photo table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE photos_photo (
            id CHAR(36) NOT NULL,
            event_ref CHAR(36) NOT NULL,
            is_public TINYINT(1) NOT NULL DEFAULT 0,
            taken_at DATETIME DEFAULT NULL,
            width SMALLINT UNSIGNED NOT NULL,
            height SMALLINT UNSIGNED NOT NULL,
            size INT UNSIGNED NOT NULL,
            original_name VARCHAR(255) NOT NULL,
            uploaded_by VARCHAR(64) NOT NULL,
            uploaded_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            INDEX photos_photo_event (event_ref, taken_at),
            INDEX photos_photo_uploaded_by (uploaded_by)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE photos_photo');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
