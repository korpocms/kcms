<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Gives every member a status (PRD 005). A member without any status
 * change gets the first status in the configured order from the day it
 * was recorded. If no status exists yet, a status "Unbekannt" is created
 * for them, so administrators see whom to correct.
 */
final class Version20261224700000 extends AbstractMigration
{
    private const string WITHOUT_STATUS = 'NOT EXISTS (SELECT 1 FROM members_member_status h WHERE h.member_id = m.id)';

    public function getDescription(): string
    {
        return 'Give every member a status';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(
            'INSERT INTO members_status (id, display_name, sort_order)
            SELECT UUID(), ?, 0 FROM DUAL
            WHERE NOT EXISTS (SELECT 1 FROM members_status)
            AND EXISTS (SELECT 1 FROM members_member m WHERE '.self::WITHOUT_STATUS.')',
            ['Unbekannt'],
        );
        $this->addSql(
            'INSERT INTO members_member_status (id, member_id, status_id, since)
            SELECT UUID(), m.id, (SELECT s.id FROM members_status s ORDER BY s.sort_order, s.display_name, s.id LIMIT 1), DATE(m.created_at)
            FROM members_member m
            WHERE '.self::WITHOUT_STATUS,
        );
    }

    public function down(Schema $schema): void
    {
        // The added status changes look like any other, so they stay.
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
