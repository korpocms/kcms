<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the images of the public pages (PRD 001, ADR 041).
 * Their files lie in persistent storage under the ID. uploaded_by names an
 * account of the Access feature, so it has no foreign key (ADR 001).
 */
final class Version20261229100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the table of the website images';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE website_media (
            id CHAR(36) NOT NULL,
            name VARCHAR(255) NOT NULL,
            mime VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            width SMALLINT UNSIGNED NOT NULL,
            height SMALLINT UNSIGNED NOT NULL,
            bytes INT UNSIGNED NOT NULL,
            uploaded_by CHAR(36) NOT NULL,
            uploaded_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            INDEX website_media_uploaded (uploaded_at, id)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE website_media');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
