<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * A semester has only a start date and lasts until the next semester
 * starts, so its end is derived (PRD 005). No two semesters start on the
 * same day; the unique index also finds the next start with one seek.
 */
final class Version20261225100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Give semesters only a start date';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_semester
            DROP INDEX semesters_semester_period,
            DROP ends_on,
            ADD UNIQUE INDEX semesters_semester_start (starts_on)');
    }

    public function down(Schema $schema): void
    {
        // The newest semester had no end; it gets half a year.
        $this->addSql('ALTER TABLE semesters_semester DROP INDEX semesters_semester_start, ADD ends_on DATE DEFAULT NULL');
        $this->addSql('UPDATE semesters_semester s JOIN (
                SELECT a.id, MIN(b.starts_on) AS next_starts_on FROM semesters_semester a
                LEFT JOIN semesters_semester b ON b.starts_on > a.starts_on GROUP BY a.id
            ) n ON n.id = s.id
            SET s.ends_on = COALESCE(n.next_starts_on - INTERVAL 1 DAY, s.starts_on + INTERVAL 6 MONTH - INTERVAL 1 DAY)');
        $this->addSql('ALTER TABLE semesters_semester MODIFY ends_on DATE NOT NULL, ADD INDEX semesters_semester_period (starts_on, ends_on)');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
