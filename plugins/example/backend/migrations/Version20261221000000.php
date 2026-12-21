<?php

declare(strict_types=1);

namespace KcmsPlugin\Example\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the notes table of the example plugin. Its name carries the
 * plugin's prefix plugin_example_ (ADR 008).
 */
final class Version20261221000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the notes table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(
            'CREATE TABLE plugin_example_note ('
            .'id BIGINT UNSIGNED AUTO_INCREMENT NOT NULL, '
            .'text VARCHAR(500) NOT NULL, '
            .'author VARCHAR(64) DEFAULT NULL, '
            .'created_at DATETIME NOT NULL, '
            .'PRIMARY KEY (id)'
            .') DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB',
        );
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE plugin_example_note');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
