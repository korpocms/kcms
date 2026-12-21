<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Semesters are ordered by their start date, so they need no sort order
 * of their own (PRD 005).
 */
final class Version20261222400000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Drop the sort order of semesters';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_semester DROP sort_order');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_semester ADD sort_order INT UNSIGNED NOT NULL DEFAULT 0');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
