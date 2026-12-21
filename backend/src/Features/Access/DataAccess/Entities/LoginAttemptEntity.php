<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Entities;

use Doctrine\DBAL\Types\Types;
use Doctrine\ORM\Mapping as ORM;

#[ORM\Entity]
#[ORM\Table(name: self::TABLE)]
#[ORM\Index(name: 'access_login_attempt_subject', columns: ['kind', 'subject_hash'])]
#[ORM\Index(name: 'access_login_attempt_expires_at', columns: ['expires_at'])]
class LoginAttemptEntity
{
    /**
     * An expiring table (ADR 033): the expiry job deletes rows whose
     * expires_at has passed.
     */
    public const string TABLE = 'access_login_attempt';

    #[ORM\Id]
    #[ORM\GeneratedValue]
    #[ORM\Column(type: Types::BIGINT, options: ['unsigned' => true])]
    public ?int $id = null;

    public function __construct(
        #[ORM\Column(type: Types::STRING, length: 16)]
        public string $kind,
        #[ORM\Column(name: 'subject_hash', type: Types::STRING, length: 64, options: ['fixed' => true])]
        public string $subjectHash,
        #[ORM\Column(name: 'failed_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $failedAt,
        #[ORM\Column(name: 'expires_at', type: Types::DATETIME_IMMUTABLE)]
        public \DateTimeImmutable $expiresAt,
    ) {}
}
