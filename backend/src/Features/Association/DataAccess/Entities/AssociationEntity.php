<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

/**
 * The single row of the association, with the ID 1.
 */
#[ORM\Entity]
#[ORM\Table(name: 'association')]
class AssociationEntity
{
    public const int ID = 1;

    public function __construct(
        #[ORM\Column(type: Types::STRING, length: 100, nullable: true)]
        public ?string $name,
        #[ORM\Column(name: 'updated_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $updatedAt,
        #[ORM\Id]
        #[ORM\Column(type: Types::SMALLINT)]
        public int $id = self::ID,
    ) {}
}
