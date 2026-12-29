<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Lets the public pages take messages (PRD 001, ADR 023).
 * website_form_submission counts the messages of the last hour for the
 * rate limit: a hash of the client address, never the message. form_key
 * signs the time a form was shown; the application creates it on first
 * use.
 */
final class Version20261229200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the rate limit of the contact form';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE website_form_submission (
            id BIGINT UNSIGNED AUTO_INCREMENT NOT NULL,
            client_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            INDEX website_form_submission_expires_at (expires_at)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
        $this->addSql('ALTER TABLE website_settings ADD form_key CHAR(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE website_settings DROP COLUMN form_key');
        $this->addSql('DROP TABLE website_form_submission');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
