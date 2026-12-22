<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Events feature (PRD 007, ADR 038) and the
 * three Verbindlichkeiten a new installation starts with.
 *
 * starts_at and ends_at hold UTC times. For an all-day event they hold
 * the first and the last day at 00:00:00 instead, as dates without a
 * zone; ends_at then names the last day itself, not the day after. A
 * repetition has a frequency, an interval, and a last day together, or
 * none of them. Skipped dates are days in the instance's time zone. A
 * feed token belongs to an account of another feature, so user_ref has
 * no foreign key (ADR 001); only the token's SHA-256 hash is stored.
 */
final class Version20261223900000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Events tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE events_obligation (
            id CHAR(36) NOT NULL,
            display_name VARCHAR(100) NOT NULL,
            abbreviation VARCHAR(20) NOT NULL,
            sort_order INT UNSIGNED NOT NULL,
            PRIMARY KEY (id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE events_event (
            id CHAR(36) NOT NULL,
            title VARCHAR(200) NOT NULL,
            description TEXT NOT NULL,
            location_name VARCHAR(200) NOT NULL,
            address VARCHAR(300) NOT NULL,
            dress_code VARCHAR(100) NOT NULL,
            starts_at DATETIME NOT NULL,
            ends_at DATETIME NOT NULL,
            all_day TINYINT(1) NOT NULL,
            is_public TINYINT(1) NOT NULL,
            obligation_id CHAR(36) NOT NULL,
            slug VARCHAR(250) NOT NULL,
            cancelled_at DATETIME DEFAULT NULL,
            repeat_frequency VARCHAR(10) DEFAULT NULL,
            repeat_interval INT UNSIGNED DEFAULT NULL,
            repeat_until DATE DEFAULT NULL,
            sequence INT UNSIGNED NOT NULL,
            created_at DATETIME NOT NULL,
            updated_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX events_event_slug (slug),
            INDEX events_event_start (starts_at),
            INDEX events_event_obligation (obligation_id),
            CONSTRAINT events_event_obligation FOREIGN KEY (obligation_id) REFERENCES events_obligation (id) ON DELETE RESTRICT,
            CONSTRAINT events_event_repetition CHECK ((repeat_frequency IS NULL) = (repeat_interval IS NULL) AND (repeat_frequency IS NULL) = (repeat_until IS NULL))
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE events_skip (
            event_id CHAR(36) NOT NULL,
            skipped_on DATE NOT NULL,
            PRIMARY KEY (event_id, skipped_on),
            CONSTRAINT events_skip_event FOREIGN KEY (event_id) REFERENCES events_event (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE events_feed_token (
            user_ref CHAR(36) NOT NULL,
            token_hash CHAR(64) NOT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (user_ref),
            UNIQUE INDEX events_feed_token_hash (token_hash)
        ) '.self::OPTIONS);
        foreach ([['inoffiziell', 'io'], ['offiziell', 'o'], ['hochoffiziell', 'ho']] as $order => [$name, $abbreviation]) {
            $this->addSql(
                'INSERT INTO events_obligation (id, display_name, abbreviation, sort_order) VALUES (?, ?, ?, ?)',
                [sprintf('0b11a700-0000-4000-8000-%012d', $order + 1), $name, $abbreviation, $order],
            );
        }
    }

    public function down(Schema $schema): void
    {
        foreach (['events_feed_token', 'events_skip', 'events_event', 'events_obligation'] as $table) {
            $this->addSql('DROP TABLE '.$table);
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
