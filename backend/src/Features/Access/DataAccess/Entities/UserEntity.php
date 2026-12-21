<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'access_user')]
class UserEntity
{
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
        #[ORM\Column(name: 'blocked_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $blockedAt,
        #[ORM\Column(name: 'admin_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $adminAt,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
    ) {}
}
