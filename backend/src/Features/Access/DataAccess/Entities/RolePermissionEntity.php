<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'access_role_permission')]
class RolePermissionEntity
{
    public function __construct(
        #[ORM\Id]
        #[ORM\ManyToOne(targetEntity: RoleEntity::class, inversedBy: 'permissions')]
        #[ORM\JoinColumn(name: 'role_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
        public RoleEntity $role,
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 128)]
        public string $permission,
    ) {}
}
