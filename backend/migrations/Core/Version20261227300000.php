<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Records the day a member last confirmed their e-mail address and each
 * of their addresses, so the start page asks again after a year
 * (PRD 005). Existing data starts unconfirmed: nobody knows when it was
 * last checked.
 */
final class Version20261227300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Record when members confirmed their addresses';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member ADD email_confirmed_at DATE DEFAULT NULL, ADD address1_confirmed_at DATE DEFAULT NULL, ADD address2_confirmed_at DATE DEFAULT NULL, ADD address3_confirmed_at DATE DEFAULT NULL, ADD address4_confirmed_at DATE DEFAULT NULL');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE members_member DROP email_confirmed_at, DROP address1_confirmed_at, DROP address2_confirmed_at, DROP address3_confirmed_at, DROP address4_confirmed_at');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
