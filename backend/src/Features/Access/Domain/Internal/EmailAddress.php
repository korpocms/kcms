<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Users log in with their e-mail address, compared case-insensitively
 * (ADR 030): addresses are stored and looked up lower-cased.
 */
final class EmailAddress
{
    public const int MAX_LENGTH = 254;

    public static function normalize(string $email): string
    {
        return mb_strtolower(trim($email), 'UTF-8');
    }

    public static function isValid(string $normalized): bool
    {
        return strlen($normalized) <= self::MAX_LENGTH
            && false !== filter_var($normalized, FILTER_VALIDATE_EMAIL, FILTER_FLAG_EMAIL_UNICODE);
    }
}
