<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Drops the flag whether a status counts as membership (PRD 005). Whether
 * someone is a member follows only from leaving and death.
 */
final class Version20261223700000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Drop the membership flag from statuses';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_status DROP is_member');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_status ADD is_member TINYINT(1) NOT NULL DEFAULT 1');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
