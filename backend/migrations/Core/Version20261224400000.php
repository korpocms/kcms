<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the single-row table of the Association feature: the name of
 * the association, which mails carry as their sender (ADR 031). Until
 * the name is first saved, the table is empty.
 */
final class Version20261224400000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the association table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE association (
            id TINYINT UNSIGNED NOT NULL,
            name VARCHAR(100) DEFAULT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            CONSTRAINT association_single_row CHECK (id = 1)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE association');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
