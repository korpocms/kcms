<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: self::TABLE)]
#[ORM\Index(name: 'access_device_user_id', columns: ['user_id'])]
#[ORM\Index(name: 'access_device_expires_at', columns: ['expires_at'])]
class DeviceEntity
{
    /**
     * An expiring table (ADR 033): the expiry job deletes revoked devices
     * whose expires_at has passed. It is NULL for active devices, which
     * the job therefore never deletes.
     */
    public const string TABLE = 'access_device';

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 36, options: ['fixed' => true])]
        public string $id,
        #[ORM\ManyToOne(targetEntity: UserEntity::class)]
        #[ORM\JoinColumn(name: 'user_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
        public UserEntity $user,
        #[ORM\Column(type: Types::STRING, length: 100)]
        public string $name,
        #[ORM\Column(name: 'password_hash', type: Types::STRING, length: 64, unique: true, options: ['fixed' => true])]
        public string $passwordHash,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
        #[ORM\Column(name: 'last_used_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $lastUsedAt = null,
        #[ORM\Column(name: 'revoked_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $revokedAt = null,
        #[ORM\Column(name: 'expires_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $expiresAt = null,
    ) {}
}
