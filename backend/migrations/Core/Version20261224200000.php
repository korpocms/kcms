<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the Notfallkontakte feature: the emergency
 * contacts of members, in the order each member gave them. A member
 * belongs to another feature, so member_ref has no foreign key (ADR 001).
 */
final class Version20261224200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the Notfallkontakte table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE notfallkontakte_contact (
            id CHAR(36) NOT NULL,
            member_ref CHAR(36) NOT NULL,
            sort_order INT UNSIGNED NOT NULL,
            name VARCHAR(200) NOT NULL,
            phone VARCHAR(50) DEFAULT NULL,
            email VARCHAR(254) DEFAULT NULL,
            comment VARCHAR(500) DEFAULT NULL,
            PRIMARY KEY (id),
            INDEX notfallkontakte_contact_member (member_ref)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE notfallkontakte_contact');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
