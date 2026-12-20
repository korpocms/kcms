<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database\Fixtures\Migrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table that MigrationRunnerTest checks for.
 */
final class Version20260101000000 extends AbstractMigration
{
    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE kcms_test_migration_fixture (id INT NOT NULL, PRIMARY KEY (id))');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE kcms_test_migration_fixture');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
