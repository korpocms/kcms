<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Lets the database refuse a Charge without Kürzel and an Amt with one
 * (PRD 005), as the application already does. Existing rows are made
 * valid first: Ämter lose their Kürzel, and a Charge without one gets its
 * name as Kürzel, so it stays a Charge until someone corrects it.
 */
final class Version20261223400000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Require a Kürzel exactly for Chargen';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('UPDATE semesters_position SET abbreviation = NULL WHERE is_charge = 0');
        $this->addSql("UPDATE semesters_position SET abbreviation = LEFT(display_name, 20) WHERE is_charge = 1 AND (abbreviation IS NULL OR abbreviation = '')");
        $this->addSql("ALTER TABLE semesters_position ADD CONSTRAINT semesters_position_charge_abbreviation
            CHECK ((is_charge = 0 AND abbreviation IS NULL) OR (is_charge = 1 AND abbreviation IS NOT NULL AND abbreviation <> ''))");
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_position DROP CONSTRAINT semesters_position_charge_abbreviation');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
