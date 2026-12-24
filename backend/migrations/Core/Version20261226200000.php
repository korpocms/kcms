<?php

declare(strict_types=1);

namespace Kcms\Migrations\Core;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

/**
 * Renames the stored grants of permissions with an own variant to their
 * scoped names, such as kartellverband.manage to kartellverband.all.manage
 * (ADR 036), so groups keep what they were granted.
 */
final class Version20261226200000 extends AbstractMigration
{
    private const array RENAMES = [
        'kartellverband.view' => 'kartellverband.all.view',
        'kartellverband.manage' => 'kartellverband.all.manage',
        'notfallkontakte.view' => 'notfallkontakte.all.view',
        'notfallkontakte.manage' => 'notfallkontakte.all.manage',
        'bierfamilie.view' => 'bierfamilie.all.view',
        'bierfamilie.manage' => 'bierfamilie.all.manage',
        'members.manage' => 'members.all.manage',
    ];

    public function getDescription(): string
    {
        return 'Name the scope of permissions with an own variant';
    }

    public function up(Schema $schema): void
    {
        foreach (self::RENAMES as $old => $new) {
            $this->addSql('UPDATE access_group_permission SET permission = ? WHERE permission = ?', [$new, $old]);
        }
    }

    public function down(Schema $schema): void
    {
        foreach (self::RENAMES as $old => $new) {
            $this->addSql('UPDATE access_group_permission SET permission = ? WHERE permission = ?', [$old, $new]);
        }
    }
}
