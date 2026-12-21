<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Hashes passwords with Argon2id, or PASSWORD_DEFAULT where PHP lacks it
 * (ADR 030). PASSWORD_DEFAULT is bcrypt, which ignores everything after
 * 72 bytes; passwords for bcrypt are therefore pre-hashed with SHA-384
 * into 64 Base64 characters, so no part of a long password is dropped.
 */
final readonly class PasswordHasher
{
    /**
     * Hashes of random passwords nobody knows. Verifying against one when
     * no account matches takes as long as a real check, so the response
     * time does not reveal whether an account exists.
     */
    private const string UNKNOWN_ACCOUNT_ARGON2ID = '$argon2id$v=19$m=65536,t=4,p=1$WnFNMC9sYm5CSDZiWTB1Lw$g+uPlBfEgMysuM+ybZPYzzABV4+6d5q4VB4NkMvL7+c';

    private const string UNKNOWN_ACCOUNT_BCRYPT = '$2y$12$4UBd3Yj3RxKJnVEtlz3C.OKy7OmZG7yBvxw5kifgb5ZnyOzd6/xzq';

    private string $algorithm;

    /**
     * @param null|string $algorithm a PASSWORD_* constant; null for Argon2id where available
     */
    public function __construct(?string $algorithm = null)
    {
        $this->algorithm = $algorithm ?? (defined('PASSWORD_ARGON2ID') ? PASSWORD_ARGON2ID : PASSWORD_DEFAULT);
    }

    public function hash(#[\SensitiveParameter] string $password): string
    {
        return password_hash(self::prepare($password, $this->algorithm), $this->algorithm);
    }

    public function verify(#[\SensitiveParameter] string $password, string $hash): bool
    {
        $algorithm = password_get_info($hash)['algo'];

        return password_verify(self::prepare($password, is_string($algorithm) ? $algorithm : ''), $hash);
    }

    /**
     * Spends the time of a check when there is no hash to check against.
     */
    public function verifyNothing(#[\SensitiveParameter] string $password): void
    {
        $this->verify($password, PASSWORD_BCRYPT === $this->algorithm ? self::UNKNOWN_ACCOUNT_BCRYPT : self::UNKNOWN_ACCOUNT_ARGON2ID);
    }

    /**
     * Whether a hash should be replaced on the next successful login,
     * because the algorithm or its cost changed.
     */
    public function needsRehash(string $hash): bool
    {
        return password_needs_rehash($hash, $this->algorithm);
    }

    private static function prepare(#[\SensitiveParameter] string $password, string $algorithm): string
    {
        return PASSWORD_BCRYPT === $algorithm ? base64_encode(hash('sha384', $password, true)) : $password;
    }
}
