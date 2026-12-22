<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Deletes every repeating event (PRD 007, ADR 038). Repeating events have
 * no API for now, so a stored series could be neither shown nor changed.
 * KCMS is still in development, so the series are deleted rather than
 * split into single events; their skipped and cancelled dates go with
 * them. The schema stays, so repetitions can return without a migration.
 * Going back cannot restore the deleted series.
 */
final class Version20261224800000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Delete repeating events';
    }

    public function up(Schema $schema): void
    {
        // The skipped and cancelled dates of a series cascade with it.
        $this->addSql('DELETE FROM events_event WHERE repeat_frequency IS NOT NULL');
    }

    public function down(Schema $schema): void
    {
        // The deleted series cannot return; the schema is unchanged.
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
