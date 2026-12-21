<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the table of the Registration feature: the requests that
 * visitors send from the login page, until an account and a member are
 * created from them or they are archived.
 */
final class Version20261222600000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create the registration request table';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE registration_request (
            id CHAR(36) NOT NULL,
            email VARCHAR(254) NOT NULL,
            first_name VARCHAR(49) NOT NULL,
            last_name VARCHAR(49) NOT NULL,
            birthday DATE NOT NULL,
            created_at DATETIME NOT NULL,
            accepted_at DATETIME DEFAULT NULL,
            archived_at DATETIME DEFAULT NULL,
            PRIMARY KEY (id),
            INDEX registration_request_created_at (created_at)
        ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE registration_request');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
