<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * A login session (ADR 030). Only the SHA-256 hash of its token is
 * stored. It is an expiring row: it ends at expiresAt, which moves with
 * the last activity but never past the maximum lifetime.
 */
final readonly class Session
{
    public function __construct(
        public string $tokenHash,
        public string $userId,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $lastSeenAt,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
