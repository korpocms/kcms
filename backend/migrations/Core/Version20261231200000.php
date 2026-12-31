<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Affiliations feature (PRD 017).
 *
 * ended_in and semester name a semester of the calendar as its year and S
 * for summer or W for winter, such as 2014S and 2014W, which sorts by
 * time. member_id and organization_id name records of other features, so
 * no foreign key covers them.
 */
final class Version20261231200000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Affiliations tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE affiliations_affiliation (
            id CHAR(36) NOT NULL PRIMARY KEY,
            member_id CHAR(36) NOT NULL,
            organization_id CHAR(36) NOT NULL,
            ended_in CHAR(5) DEFAULT NULL,
            UNIQUE INDEX affiliations_affiliation_member_organization (member_id, organization_id),
            INDEX affiliations_affiliation_organization (organization_id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE affiliations_step (
            affiliation_id CHAR(36) NOT NULL,
            position SMALLINT NOT NULL,
            semester CHAR(5) NOT NULL,
            title VARCHAR(100) NOT NULL,
            note VARCHAR(500) DEFAULT NULL,
            PRIMARY KEY (affiliation_id, position),
            CONSTRAINT affiliations_step_affiliation FOREIGN KEY (affiliation_id) REFERENCES affiliations_affiliation (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE affiliations_step');
        $this->addSql('DROP TABLE affiliations_affiliation');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
