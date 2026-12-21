<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Replaces the user's blocked flag with the time of blocking, NULL while
 * the account is not blocked. Accounts blocked before have no known time,
 * so they get the time of the migration.
 */
final class Version20261222100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Record when a user was blocked';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE access_user ADD blocked_at DATETIME DEFAULT NULL');
        $this->addSql('UPDATE access_user SET blocked_at = UTC_TIMESTAMP() WHERE blocked = 1');
        $this->addSql('ALTER TABLE access_user DROP blocked');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE access_user ADD blocked TINYINT(1) NOT NULL DEFAULT 0');
        $this->addSql('UPDATE access_user SET blocked = 1 WHERE blocked_at IS NOT NULL');
        $this->addSql('ALTER TABLE access_user ALTER blocked DROP DEFAULT');
        $this->addSql('ALTER TABLE access_user DROP blocked_at');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
