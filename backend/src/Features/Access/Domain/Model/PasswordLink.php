<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * The live password link of an account (ADR 030). Only the SHA-256 hash
 * of its token is stored. It is an expiring row: it ends at expiresAt or
 * when it is used or replaced by a newer link of the account. issuedBy is
 * the user who issued it, null for a link the account holder asked for.
 */
final readonly class PasswordLink
{
    public function __construct(
        public string $userId,
        public string $tokenHash,
        public PasswordLinkKind $kind,
        public ?string $issuedBy,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $expiresAt,
    ) {}
}
