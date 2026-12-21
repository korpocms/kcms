<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the Kartellverband feature: a member's KV number,
 * unique across members. The member is a reference without a foreign
 * key, because it belongs to the Members feature (ADR 001).
 */
final class Version20261222500000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the Kartellverband table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE kartellverband_member (
            member_ref CHAR(36) NOT NULL,
            kv_number VARCHAR(5) NOT NULL,
            PRIMARY KEY (member_ref),
            UNIQUE INDEX kartellverband_member_number (kv_number)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE kartellverband_member');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
