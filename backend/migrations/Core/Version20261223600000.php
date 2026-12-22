<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Records leaving and death as dates on the member instead of as
 * statuses (PRD 005). Installations that modelled them as statuses named
 * Ausgetreten or Verstorben get the date of the first such change; those
 * changes and statuses are removed, so the status before stays the last
 * one.
 */
final class Version20261223600000 extends AbstractMigration
{
    private const array STATUSES = ['left_at' => 'Ausgetreten', 'died_at' => 'Verstorben'];

    public function getDescription(): string
    {
        return 'Record leaving and death as dates on the member';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member ADD left_at DATE DEFAULT NULL, ADD died_at DATE DEFAULT NULL');
        foreach (self::STATUSES as $column => $name) {
            $this->addSql(
                "UPDATE members_member m SET m.{$column} = (
                    SELECT MIN(h.since) FROM members_member_status h
                    JOIN members_status s ON s.id = h.status_id
                    WHERE h.member_id = m.id AND s.display_name = ?
                )
                WHERE EXISTS (
                    SELECT 1 FROM members_member_status h
                    JOIN members_status s ON s.id = h.status_id
                    WHERE h.member_id = m.id AND s.display_name = ?
                )",
                [$name, $name],
            );
            $this->addSql('DELETE h FROM members_member_status h JOIN members_status s ON s.id = h.status_id WHERE s.display_name = ?', [$name]);
            $this->addSql('DELETE FROM members_status WHERE display_name = ?', [$name]);
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member DROP left_at, DROP died_at');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
