<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\Common\Collections\ArrayCollection;
use Doctrine\Common\Collections\Collection;
use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'access_user')]
class UserEntity
{
    /** @var Collection<int, RoleEntity> */
    #[ORM\ManyToMany(targetEntity: RoleEntity::class)]
    #[ORM\JoinTable(name: 'access_user_role')]
    #[ORM\JoinColumn(name: 'user_id', referencedColumnName: 'id', onDelete: 'CASCADE')]
    #[ORM\InverseJoinColumn(name: 'role_id', referencedColumnName: 'id', onDelete: 'CASCADE')]
    public Collection $roles;

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 36, options: ['fixed' => true])]
        public string $id,
        #[ORM\Column(type: Types::STRING, length: 254, unique: true)]
        public string $email,
        #[ORM\Column(name: 'display_name', type: Types::STRING, length: 100)]
        public string $displayName,
        #[ORM\Column(name: 'password_hash', type: Types::STRING, length: 255, nullable: true)]
        public ?string $passwordHash,
        #[ORM\Column(type: Types::BOOLEAN)]
        public bool $blocked,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
    ) {
        $this->roles = new ArrayCollection();
    }
}
