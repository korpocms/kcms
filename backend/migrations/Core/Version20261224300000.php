<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the password links of the Access feature
 * (ADR 030): at most one live link per account, stored only as the
 * SHA-256 hash of its token. Links are expiring rows (ADR 033).
 */
final class Version20261224300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the password link table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE access_password_link (
            user_id CHAR(36) NOT NULL,
            token_hash CHAR(64) NOT NULL,
            kind VARCHAR(16) NOT NULL,
            issued_by CHAR(36) DEFAULT NULL,
            created_at DATETIME NOT NULL,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (user_id),
            UNIQUE INDEX access_password_link_token_hash (token_hash),
            INDEX access_password_link_expires_at (expires_at),
            CONSTRAINT access_password_link_user FOREIGN KEY (user_id) REFERENCES access_user (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE access_password_link');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
