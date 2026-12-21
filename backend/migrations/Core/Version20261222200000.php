<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Creates the tables of the Members and Semesters features (PRD 005).
 * A member's status in effect is its latest change on or before a day;
 * the unique index (member_id, since) answers that with one seek. An
 * assignment references its member without a foreign key, because the
 * member belongs to another feature (ADR 001).
 */
final class Version20261222200000 extends AbstractMigration
{
    private const string OPTIONS = 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci ENGINE = InnoDB';

    public function getDescription(): string
    {
        return 'Create the Members and Semesters tables';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('CREATE TABLE members_status (
            id CHAR(36) NOT NULL,
            display_name VARCHAR(100) NOT NULL,
            sort_order INT UNSIGNED NOT NULL,
            is_member TINYINT(1) NOT NULL,
            PRIMARY KEY (id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE members_member (
            id CHAR(36) NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            user_ref CHAR(36) DEFAULT NULL,
            created_at DATETIME NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX members_member_user (user_ref)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE members_member_status (
            id CHAR(36) NOT NULL,
            member_id CHAR(36) NOT NULL,
            status_id CHAR(36) NOT NULL,
            since DATE NOT NULL,
            PRIMARY KEY (id),
            UNIQUE INDEX members_member_status_since (member_id, since),
            INDEX members_member_status_status (status_id),
            CONSTRAINT members_member_status_member FOREIGN KEY (member_id) REFERENCES members_member (id) ON DELETE CASCADE,
            CONSTRAINT members_member_status_status FOREIGN KEY (status_id) REFERENCES members_status (id) ON DELETE RESTRICT
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE semesters_semester (
            id CHAR(36) NOT NULL,
            display_name VARCHAR(100) NOT NULL,
            sort_order INT UNSIGNED NOT NULL,
            starts_on DATE NOT NULL,
            ends_on DATE NOT NULL,
            PRIMARY KEY (id),
            INDEX semesters_semester_period (starts_on, ends_on)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE semesters_position (
            id CHAR(36) NOT NULL,
            display_name VARCHAR(100) NOT NULL,
            sort_order INT UNSIGNED NOT NULL,
            PRIMARY KEY (id)
        ) '.self::OPTIONS);
        $this->addSql('CREATE TABLE semesters_assignment (
            semester_id CHAR(36) NOT NULL,
            position_id CHAR(36) NOT NULL,
            member_ref CHAR(36) NOT NULL,
            PRIMARY KEY (semester_id, position_id, member_ref),
            INDEX semesters_assignment_member (member_ref, semester_id),
            INDEX semesters_assignment_position (position_id),
            CONSTRAINT semesters_assignment_semester FOREIGN KEY (semester_id) REFERENCES semesters_semester (id) ON DELETE RESTRICT,
            CONSTRAINT semesters_assignment_position FOREIGN KEY (position_id) REFERENCES semesters_position (id) ON DELETE RESTRICT
        ) '.self::OPTIONS);
    }

    public function down(Schema $schema): void
    {
        foreach (['semesters_assignment', 'semesters_position', 'semesters_semester', 'members_member_status', 'members_member', 'members_status'] as $table) {
            $this->addSql('DROP TABLE '.$table);
        }
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
