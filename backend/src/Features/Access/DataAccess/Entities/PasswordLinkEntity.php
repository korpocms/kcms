<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: self::TABLE)]
#[ORM\Index(name: 'access_password_link_expires_at', columns: ['expires_at'])]
class PasswordLinkEntity
{
    /**
     * An expiring table (ADR 033): the expiry job deletes rows whose
     * expires_at has passed.
     */
    public const string TABLE = 'access_password_link';

    public function __construct(
        #[ORM\Id]
        #[ORM\Column(name: 'user_id', type: Types::STRING, length: 36, options: ['fixed' => true])]
        public string $userId,
        #[ORM\Column(name: 'token_hash', type: Types::STRING, length: 64, unique: true, options: ['fixed' => true])]
        public string $tokenHash,
        #[ORM\Column(type: Types::STRING, length: 16)]
        public string $kind,
        #[ORM\Column(name: 'issued_by', type: Types::STRING, length: 36, nullable: true, options: ['fixed' => true])]
        public ?string $issuedBy,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
        #[ORM\Column(name: 'expires_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $expiresAt,
    ) {}
}
