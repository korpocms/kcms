<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * An account. The e-mail address is stored lower-cased, so it is compared
 * case-insensitively (ADR 030). An account without a password hash
 * cannot log in yet. The block time is null while the account is not blocked,
 * the admin time while it is no administrator.
 */
final readonly class User
{
    public function __construct(
        public string $id,
        public string $email,
        public string $displayName,
        public ?string $passwordHash,
        public ?\DateTimeImmutable $blockedAt,
        public ?\DateTimeImmutable $adminAt,
        public \DateTimeImmutable $createdAt,
    ) {}
}
