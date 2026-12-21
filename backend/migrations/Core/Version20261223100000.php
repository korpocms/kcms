<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the permissions that groups, such as statuses and
 * positions, grant their members (ADR 027, ADR 036).
 */
final class Version20261223100000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the group permission table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE access_group_permission (
            group_ref VARCHAR(160) NOT NULL,
            permission VARCHAR(160) NOT NULL,
            PRIMARY KEY (group_ref, permission)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE access_group_permission');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
