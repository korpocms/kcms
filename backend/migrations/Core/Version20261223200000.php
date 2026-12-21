<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Gives positions an abbreviation and marks which are Chargen (PRD 005).
 * Existing positions become Ämter without an abbreviation.
 */
final class Version20261223200000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add the abbreviation and Charge flag to positions';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_position
            ADD abbreviation VARCHAR(20) DEFAULT NULL,
            ADD is_charge TINYINT(1) NOT NULL DEFAULT 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_position DROP abbreviation, DROP is_charge');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
