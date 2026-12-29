<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Website feature, the public pages (PRD 001,
 * ADR 022), and its settings row without a homepage.
 *
 * A page names its published revision, and the foreign key covers the
 * page too, so it is always a revision of the same page. A page must be
 * unpublished before it is deleted; its revisions then go with it. The
 * homepage cannot be deleted. author_id names an account of the Access
 * feature, so it has no foreign key (ADR 001).
 */
final class Version20261229000000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Website tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE website_page (
            id CHAR(36) NOT NULL,
            slug VARCHAR(100) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            published_revision_id CHAR(36) DEFAULT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX website_page_slug (slug),
            INDEX website_page_published (id, published_revision_id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE website_revision (
            id CHAR(36) NOT NULL,
            page_id CHAR(36) NOT NULL,
            number INT UNSIGNED NOT NULL,
            author_id CHAR(36) NOT NULL,
            created_at DATETIME NOT NULL,
            title VARCHAR(200) NOT NULL,
            seo JSON NOT NULL,
            blocks JSON NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX website_revision_number (page_id, number),
            UNIQUE INDEX website_revision_page (page_id, id),
            CONSTRAINT website_revision_page FOREIGN KEY (page_id) REFERENCES website_page (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('ALTER TABLE website_page ADD CONSTRAINT website_page_published FOREIGN KEY (id, published_revision_id) REFERENCES website_revision (page_id, id)');
        $this->addSql('CREATE TABLE website_settings (
            id TINYINT UNSIGNED NOT NULL,
            homepage_page_id CHAR(36) DEFAULT NULL,
            contact_email VARCHAR(254) DEFAULT NULL,
            PRIMARY KEY (id),
            INDEX website_settings_homepage (homepage_page_id),
            CONSTRAINT website_settings_homepage FOREIGN KEY (homepage_page_id) REFERENCES website_page (id),
            CONSTRAINT website_settings_single_row CHECK (id = 1)
        ) '.self::OPTIONS);
        $this->addSql('INSERT INTO website_settings (id) VALUES (1)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE website_settings');
        $this->addSql('ALTER TABLE website_page DROP FOREIGN KEY website_page_published');
        $this->addSql('DROP TABLE website_revision');
        $this->addSql('DROP TABLE website_page');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
