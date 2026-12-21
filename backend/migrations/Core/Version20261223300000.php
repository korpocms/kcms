<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Records whether the Convent discharged a Charge held in a semester
 * (PRD 005). Existing assignments start as not discharged.
 */
final class Version20261223300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add the discharge flag to assignments';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_assignment ADD is_discharged TINYINT(1) NOT NULL DEFAULT 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_assignment DROP is_discharged');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
