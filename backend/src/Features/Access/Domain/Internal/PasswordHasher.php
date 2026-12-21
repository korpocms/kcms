<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Hashes passwords with Argon2id (ADR 030), which the required sodium
 * extension guarantees.
 */
final readonly class PasswordHasher
{
    /** Hash of a random password nobody knows. */
    private const string UNKNOWN_ACCOUNT = '$argon2id$v=19$m=65536,t=4,p=1$WnFNMC9sYm5CSDZiWTB1Lw$g+uPlBfEgMysuM+ybZPYzzABV4+6d5q4VB4NkMvL7+c';

    public function hash(#[\SensitiveParameter] string $password): string
    {
        return password_hash($password, PASSWORD_ARGON2ID);
    }

    /**
     * Without a hash, checks against one nobody can match, so a missing
     * account takes as long to reject as a wrong password.
     */
    public function verify(#[\SensitiveParameter] string $password, ?string $hash): bool
    {
        return password_verify($password, $hash ?? self::UNKNOWN_ACCOUNT) && null !== $hash;
    }

    /**
     * Whether a hash should be replaced on the next successful login,
     * because the Argon2id cost changed.
     */
    public function needsRehash(string $hash): bool
    {
        return password_needs_rehash($hash, PASSWORD_ARGON2ID);
    }
}
