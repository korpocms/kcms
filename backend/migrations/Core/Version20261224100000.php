<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Stores each member's Leibbursch since a day. A member's Leibfüchse are
 * those who name the member, so they need no table of their own. Members
 * are references to the feature that owns them, without foreign keys.
 */
final class Version20261224100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the Leibbursch table of the Bierfamilie';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE bierfamilie_leibbursch (
            member_ref CHAR(36) NOT NULL,
            leibbursch_ref CHAR(36) NOT NULL,
            since DATE NOT NULL,
            PRIMARY KEY (member_ref),
            INDEX bierfamilie_leibbursch_leibbursch (leibbursch_ref)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE bierfamilie_leibbursch');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
