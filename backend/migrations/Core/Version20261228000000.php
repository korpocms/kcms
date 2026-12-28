<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Lets a Charge be recorded as not discharged, apart from not decided yet
 * (PRD 005). Nobody could record "not discharged" before, so every Charge
 * not discharged becomes undecided.
 */
final class Version20261228000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Allow an undecided discharge on assignments';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_assignment MODIFY is_discharged TINYINT(1) DEFAULT NULL');
        $this->addSql('UPDATE semesters_assignment SET is_discharged = NULL WHERE is_discharged = 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('UPDATE semesters_assignment SET is_discharged = 0 WHERE is_discharged IS NULL');
        $this->addSql('ALTER TABLE semesters_assignment MODIFY is_discharged TINYINT(1) NOT NULL DEFAULT 0');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
