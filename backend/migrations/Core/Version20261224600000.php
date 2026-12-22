<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Index;
use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Indexes the log table by level and by channel, so the technical view
 * of ADR 035 filters by them. An InnoDB secondary index carries the
 * primary key, so each also serves "newest id first" within its value.
 */
final class Version20261224600000 extends AbstractMigration
{
    private const string TABLE = 'core_log';

    public function getDescription(): string
    {
        return 'Index the log table by level and channel';
    }

    public function up(Schema $schema): void
    {
        foreach (self::indexes() as $index) {
            $this->addSql($this->platform->getCreateIndexSQL($index, self::TABLE));
        }
    }

    public function down(Schema $schema): void
    {
        $this->addSql($this->platform->getDropIndexSQL('core_log_channel', self::TABLE));
        $this->addSql($this->platform->getDropIndexSQL('core_log_level', self::TABLE));
    }

    public function isTransactional(): bool
    {
        return false;
    }

    /**
     * @return list<Index>
     */
    private static function indexes(): array
    {
        return [
            Index::editor()->setUnquotedName('core_log_level')->setUnquotedColumnNames('level')->create(),
            Index::editor()->setUnquotedName('core_log_channel')->setUnquotedColumnNames('channel')->create(),
        ];
    }
}
