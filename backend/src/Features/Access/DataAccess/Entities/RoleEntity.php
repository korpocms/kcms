<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'access_role')]
class RoleEntity
{
    /** @var Collection<int, RolePermissionEntity> */
    #[ORM\OneToMany(targetEntity: RolePermissionEntity::class, mappedBy: 'role')]
    public Collection $permissions;

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 36, options: ['fixed' => true])]
        public string $id,
        #[ORM\Column(type: Types::STRING, length: 100)]
        public string $name,
        #[ORM\Column(type: Types::STRING, length: 16, unique: true, nullable: true)]
        public ?string $builtin,
    ) {
        $this->permissions = new ArrayCollection();
    }
}
