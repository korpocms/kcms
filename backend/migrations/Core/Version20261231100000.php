<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Chargieren feature (PRD 016).
 *
 * starts_at is a UTC time; for an all-day date it is midnight of the day,
 * which stands for a date without a zone, as in events_event. A date has
 * no end: it lasts until the end of its day. host_id and member_id name
 * records of other features, so no foreign key covers them.
 */
final class Version20261231100000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Chargieren tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE chargieren_date (
            id CHAR(36) NOT NULL PRIMARY KEY,
            slug VARCHAR(250) NOT NULL,
            name VARCHAR(200) NOT NULL,
            starts_at DATETIME NOT NULL,
            all_day TINYINT(1) NOT NULL,
            location VARCHAR(200) NOT NULL,
            dress_code VARCHAR(100) NOT NULL,
            host_id CHAR(36) DEFAULT NULL,
            cancelled_at DATETIME DEFAULT NULL,
            sequence INT UNSIGNED NOT NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            UNIQUE INDEX chargieren_date_slug (slug),
            INDEX chargieren_date_starts_at (starts_at),
            INDEX chargieren_date_host (host_id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE chargieren_participant (
            date_id CHAR(36) NOT NULL,
            member_id CHAR(36) NOT NULL,
            PRIMARY KEY (date_id, member_id),
            INDEX chargieren_participant_member (member_id),
            CONSTRAINT chargieren_participant_date FOREIGN KEY (date_id) REFERENCES chargieren_date (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE chargieren_participant');
        $this->addSql('DROP TABLE chargieren_date');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
