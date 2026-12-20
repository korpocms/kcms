<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database\Fixtures\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Runs after Version20260101000000 and needs its table.
 */
final class Version20260102000000 extends AbstractMigration
{
    public function up(Schema $schema): void
    {
        $this->addSql('INSERT INTO kcms_test_migration_fixture (id) VALUES (1)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DELETE FROM kcms_test_migration_fixture');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
