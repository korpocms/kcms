<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * Proves when a form was shown: the time with its signature, so a visitor
 * cannot claim to have taken longer to fill it in. Nothing about the
 * visitor is stored for it.
 */
final readonly class FormToken
{
    public static function issue(#[\SensitiveParameter] string $key, \DateTimeImmutable $now): string
    {
        $shownAt = (string) $now->getTimestamp();

        return $shownAt.'.'.self::sign($key, $shownAt);
    }

    /**
     * How many seconds ago the token was issued, or null if it was not
     * issued with this key.
     */
    public static function age(#[\SensitiveParameter] string $key, string $token, \DateTimeImmutable $now): ?int
    {
        if (1 !== preg_match('/^(\d{1,12})\.([0-9a-f]{64})$/D', $token, $match) || !hash_equals(self::sign($key, $match[1]), $match[2])) {
            return null;
        }

        return $now->getTimestamp() - (int) $match[1];
    }

    private static function sign(#[\SensitiveParameter] string $key, string $shownAt): string
    {
        return hash_hmac('sha256', 'website-contact-form:'.$shownAt, $key);
    }
}
