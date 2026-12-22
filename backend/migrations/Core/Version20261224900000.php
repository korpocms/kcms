<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Removes the end date of semesters (PRD 005): a semester lasts until the
 * next one starts, so no two semesters may start on the same day. Going
 * back sets each end to the day before the next start, and the last
 * semester ends after six months.
 */
final class Version20261224900000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Derive semester ends from the next start';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_semester DROP INDEX semesters_semester_period, DROP ends_on, ADD UNIQUE INDEX semesters_semester_start (starts_on)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_semester DROP INDEX semesters_semester_start, ADD ends_on DATE DEFAULT NULL');
        $this->addSql('UPDATE semesters_semester s SET ends_on = COALESCE(
            (SELECT DATE_SUB(MIN(n.starts_on), INTERVAL 1 DAY) FROM (SELECT starts_on FROM semesters_semester) n WHERE n.starts_on > s.starts_on),
            DATE_SUB(DATE_ADD(s.starts_on, INTERVAL 6 MONTH), INTERVAL 1 DAY)
        )');
        $this->addSql('ALTER TABLE semesters_semester MODIFY ends_on DATE NOT NULL, ADD INDEX semesters_semester_period (starts_on, ends_on)');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
