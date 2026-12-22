<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Stores personal feed tokens instead of their hashes, so an account can
 * see its feed address again (ADR 038). A hash cannot be turned back into
 * its token, so the existing tokens are dropped; each account gets a new
 * one when it next opens its feeds.
 */
final class Version20261224300000 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Store personal feed tokens instead of their hashes';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('DELETE FROM events_feed_token');
        $this->addSql('ALTER TABLE events_feed_token
            DROP INDEX events_feed_token_hash,
            DROP COLUMN token_hash,
            ADD token CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL AFTER user_ref,
            ADD UNIQUE INDEX events_feed_token_token (token)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DELETE FROM events_feed_token');
        $this->addSql('ALTER TABLE events_feed_token
            DROP INDEX events_feed_token_token,
            DROP COLUMN token,
            ADD token_hash CHAR(64) NOT NULL AFTER user_ref,
            ADD UNIQUE INDEX events_feed_token_hash (token_hash)');
    }

    public function isTransactional(): bool
    {
        return false;
    }
}
