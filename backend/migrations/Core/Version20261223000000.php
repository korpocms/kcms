<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Widens the highest accepted index sequence of the repository sources to
 * BIGINT UNSIGNED: the official repository numbers its index in
 * milliseconds (tools/release, ADR 016), which INT UNSIGNED cannot hold.
 * MariaDB and MySQL, the only supported databases (ADR 006), share the
 * MODIFY syntax.
 */
final class Version20261223000000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Widen the accepted index sequence';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE packages_source MODIFY highest_sequence BIGINT UNSIGNED NOT NULL');
    }

    /**
     * Fails on purpose once an accepted sequence no longer fits.
     */
    public function down(Schema $schema): void
    {
        $this->addSql('ALTER TABLE packages_source MODIFY highest_sequence INT UNSIGNED NOT NULL');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
