<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Replaces the roles with the administrator time of an account (ADR 027,
 * ADR 030): holders of the Administrator role become administrators since
 * their account was created. The Visitor role's permissions are fixed in
 * code as always granted, so all role tables go.
 */
final class Version20261222300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Replace roles with the administrator time';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE access_user ADD admin_at DATETIME DEFAULT NULL');
        $this->addSql("UPDATE access_user u SET admin_at = u.created_at WHERE EXISTS (
            SELECT 1 FROM access_user_role ur JOIN access_role r ON r.id = ur.role_id
            WHERE ur.user_id = u.id AND r.builtin = 'administrator'
        )");
        $this->addSql('DROP TABLE access_user_role');
        $this->addSql('DROP TABLE access_role_permission');
        $this->addSql('DROP TABLE access_role');
    }

    public function down(Schema $schema): void
    {
        $this->throwIrreversibleMigrationException('Roles and their permissions cannot be restored from the administrator time.');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
