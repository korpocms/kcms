<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: 'registration_request')]
class RequestEntity
{
    public function __construct(
        #[ORM\Id]
        #[ORM\Column(type: Types::STRING, length: 36, options: ['fixed' => true])]
        public string $id,
        #[ORM\Column(type: Types::STRING, length: 254)]
        public string $email,
        #[ORM\Column(name: 'first_name', type: Types::STRING, length: 49)]
        public string $firstName,
        #[ORM\Column(name: 'last_name', type: Types::STRING, length: 49)]
        public string $lastName,
        #[ORM\Column(type: Types::DATE_IMMUTABLE)]
        public \DateTimeImmutable $birthday,
        #[ORM\Column(name: 'created_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $createdAt,
        #[ORM\Column(name: 'accepted_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $acceptedAt = null,
        #[ORM\Column(name: 'archived_at', type: Types::DATETIME_IMMUTABLE, nullable: true)]
        public ?\DateTimeImmutable $archivedAt = null,
    ) {}
}
