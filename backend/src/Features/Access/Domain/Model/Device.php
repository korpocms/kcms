<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * A device that syncs contacts with a password of its own (ADR 046). Only
 * the SHA-256 hash of the password is stored. A revoked device is an
 * expiring row: until expiresAt it still tells its app that the access
 * has ended. An active device never expires.
 */
final readonly class Device
{
    public function __construct(
        public string $id,
        public string $userId,
        public string $name,
        public string $passwordHash,
        public \DateTimeImmutable $createdAt,
        public ?\DateTimeImmutable $lastUsedAt = null,
        public ?\DateTimeImmutable $revokedAt = null,
        public ?\DateTimeImmutable $expiresAt = null,
    ) {}
}
