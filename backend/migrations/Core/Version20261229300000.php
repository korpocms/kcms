<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the navigation of the public pages (PRD 001, ADR 022). An entry
 * leads either to a page or to an external address; it goes with its page.
 */
final class Version20261229300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the navigation of the Website';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE website_navigation (
            position SMALLINT UNSIGNED NOT NULL,
            label VARCHAR(100) NOT NULL,
            page_id CHAR(36) DEFAULT NULL,
            url VARCHAR(2000) DEFAULT NULL,
            PRIMARY KEY (position),
            INDEX website_navigation_page (page_id),
            CONSTRAINT website_navigation_page FOREIGN KEY (page_id) REFERENCES website_page (id) ON DELETE CASCADE,
            CONSTRAINT website_navigation_target CHECK ((page_id IS NULL) <> (url IS NULL))
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE website_navigation');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
