<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the single-row settings table of the Semesters feature with the
 * handover period: the days around the turn of the semester in which
 * outgoing and incoming office holders both keep the permissions of their
 * position (PRD 005). It starts at 4 weeks.
 */
final class Version20261225200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the semesters_settings table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE semesters_settings (
            id TINYINT UNSIGNED NOT NULL,
            handover_days SMALLINT NOT NULL,
            PRIMARY KEY (id),
            CONSTRAINT semesters_settings_single_row CHECK (id = 1),
            CONSTRAINT semesters_settings_handover_days CHECK (handover_days BETWEEN 0 AND 90)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
        $this->addSql('INSERT INTO semesters_settings (id, handover_days) VALUES (1, 28)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE semesters_settings');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
