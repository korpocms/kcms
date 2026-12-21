<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * The password rules of ADR 030: 12 to 128 characters, so long
 * passphrases with spaces and umlauts fit, and no composition rules. The
 * blocklist of common and leaked passwords is deferred (ADR 030).
 */
final readonly class PasswordPolicy
{
    public const int MIN_LENGTH = 12;

    public const int MAX_LENGTH = 128;

    /**
     * Null if the password keeps the rules.
     */
    #[\NoDiscard]
    public function check(#[\SensitiveParameter] string $password): ?CheckPasswordFailure
    {
        $length = mb_strlen($password, 'UTF-8');
        if ($length < self::MIN_LENGTH) {
            return CheckPasswordFailure::TooShort;
        }
        if ($length > self::MAX_LENGTH) {
            return CheckPasswordFailure::TooLong;
        }

        return null;
    }
}
