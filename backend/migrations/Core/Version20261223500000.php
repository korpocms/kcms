<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Lets positions no longer in use be archived (PRD 005). Existing
 * positions stay active.
 */
final class Version20261223500000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Add the archived flag to positions';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_position ADD is_archived TINYINT(1) NOT NULL DEFAULT 0');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE semesters_position DROP is_archived');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
