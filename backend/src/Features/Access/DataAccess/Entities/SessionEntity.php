<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: self::TABLE)]
#[ORM\Index(name: 'access_session_expires_at', columns: ['expires_at'])]
class SessionEntity
{
    /**
     * An expiring table (ADR 033): the expiry job deletes rows whose
     * expires_at has passed.
     */
    public const string TABLE = 'access_session';

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(name: 'token_hash', type: Types::STRING, length: 64, options: ['fixed' => true])]
        public string $tokenHash,
        #[ORM\ManyToOne(targetEntity: UserEntity::class)]
        #[ORM\JoinColumn(name: 'user_id', referencedColumnName: 'id', nullable: false, onDelete: 'CASCADE')]
        public UserEntity $user,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
        #[ORM\Column(name: 'last_seen_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $lastSeenAt,
        #[ORM\Column(name: 'expires_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $expiresAt,
    ) {}
}
