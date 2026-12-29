<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The addresses outside the website that a link may lead to: https, mail,
 * and telephone. Every other scheme is refused, above all javascript.
 */
final readonly class LinkAddress
{
    public const int MAX_LENGTH = 2000;

    public static function isAllowed(string $address): bool
    {
        // White space and control characters let browsers read another
        // scheme than this check does.
        return strlen($address) <= self::MAX_LENGTH
            && 1 === preg_match('~^(?:https://[a-z0-9\x80-\xFF][^\s\\\\\x00-\x1F\x7F]*|mailto:[^\s@\x00-\x1F\x7F]+@[^\s@\x00-\x1F\x7F]+|tel:\+?[0-9][0-9().\/-]*)$~iD', $address);
    }
}
