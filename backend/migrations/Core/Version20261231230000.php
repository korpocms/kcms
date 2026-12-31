<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the DistributionLists feature, the Verteiler
 * (PRD 014).
 *
 * A status without a rule has the rule "never", and a position without one
 * adds nothing. A choice is the member's own, kept while a rule does not
 * allow it. subject_ref and member_ref name records of other features, so
 * no foreign key covers them. The name is unique ignoring case, by the
 * collation.
 */
final class Version20261231230000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the DistributionLists tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE distribution_list (
            id CHAR(36) NOT NULL PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            description VARCHAR(200) DEFAULT NULL,
            hidden TINYINT(1) NOT NULL,
            UNIQUE INDEX distribution_list_name (name)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE distribution_list_rule (
            list_id CHAR(36) NOT NULL,
            subject_kind VARCHAR(20) NOT NULL,
            subject_ref CHAR(36) NOT NULL,
            rule VARCHAR(20) NOT NULL,
            PRIMARY KEY (list_id, subject_kind, subject_ref),
            INDEX distribution_list_rule_subject (subject_kind, subject_ref),
            CONSTRAINT distribution_list_rule_list FOREIGN KEY (list_id) REFERENCES distribution_list (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE distribution_list_choice (
            list_id CHAR(36) NOT NULL,
            member_ref CHAR(36) NOT NULL,
            on_list TINYINT(1) NOT NULL,
            PRIMARY KEY (list_id, member_ref),
            INDEX distribution_list_choice_member (member_ref),
            CONSTRAINT distribution_list_choice_list FOREIGN KEY (list_id) REFERENCES distribution_list (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE distribution_list_entry (
            list_id CHAR(36) NOT NULL,
            member_ref CHAR(36) NOT NULL,
            PRIMARY KEY (list_id, member_ref),
            INDEX distribution_list_entry_member (member_ref),
            CONSTRAINT distribution_list_entry_list FOREIGN KEY (list_id) REFERENCES distribution_list (id) ON DELETE CASCADE
        ) '.self::OPTIONS);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE distribution_list_entry');
        $this->addSql('DROP TABLE distribution_list_choice');
        $this->addSql('DROP TABLE distribution_list_rule');
        $this->addSql('DROP TABLE distribution_list');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
