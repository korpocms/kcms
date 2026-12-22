<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Lets single dates of a series be cancelled (PRD 007). Like skipped
 * dates, cancelled dates are days in the instance's time zone; a date is
 * never both.
 */
final class Version20261224600000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store cancelled dates of event series';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE events_cancelled_date (
            event_id CHAR(36) NOT NULL,
            cancelled_on DATE NOT NULL,
            PRIMARY KEY (event_id, cancelled_on),
            CONSTRAINT events_cancelled_date_event FOREIGN KEY (event_id) REFERENCES events_event (id) ON DELETE CASCADE
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE events_cancelled_date');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
