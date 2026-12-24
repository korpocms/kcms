<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the devices of the Access feature that sync
 * contacts (ADR 046), each stored with only the SHA-256 hash of its
 * password. Revoked devices are expiring rows (ADR 033); the expiry of an
 * active device is NULL, so it is never deleted.
 */
final class Version20261226100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the device table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE access_device (
            id CHAR(36) NOT NULL,
            user_id CHAR(36) NOT NULL,
            name VARCHAR(100) NOT NULL,
            password_hash CHAR(64) NOT NULL,
            created_at DATETIME NOT NULL,
            last_used_at DATETIME DEFAULT NULL,
            revoked_at DATETIME DEFAULT NULL,
            expires_at DATETIME DEFAULT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX access_device_password_hash (password_hash),
            INDEX access_device_user_id (user_id),
            INDEX access_device_expires_at (expires_at),
            CONSTRAINT access_device_user FOREIGN KEY (user_id) REFERENCES access_user (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE access_device');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
