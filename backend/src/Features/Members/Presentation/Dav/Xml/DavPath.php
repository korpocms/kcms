<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Xml;

/**
 * The paths of contacts sync (ADR 046). Collections end with a slash in
 * every answer, but are found without it too.
 */
final class DavPath
{
    public const string ROOT = '/dav/';

    public const string PRINCIPAL = '/dav/me/';

    /** The collection of address books. */
    public const string HOME = '/dav/books/';

    public const string BOOK = '/dav/books/members/';

    private const string CARD_EXTENSION = '.vcf';

    private function __construct() {}

    /**
     * The path of a request, decoded and with the slash of a collection.
     */
    public static function normalized(string $path): string
    {
        $decoded = rawurldecode($path);

        return self::isCollection($decoded.'/') ? $decoded.'/' : $decoded;
    }

    public static function isCollection(string $normalized): bool
    {
        return in_array($normalized, [self::ROOT, self::PRINCIPAL, self::HOME, self::BOOK], true);
    }

    public static function ofCard(string $memberId): string
    {
        return self::BOOK.rawurlencode($memberId).self::CARD_EXTENSION;
    }

    /**
     * The member whose card has the path, or null if it is no path of a
     * card.
     */
    public static function memberId(string $normalized): ?string
    {
        return str_starts_with($normalized, self::BOOK) && str_ends_with($normalized, self::CARD_EXTENSION)
            ? substr($normalized, strlen(self::BOOK), -strlen(self::CARD_EXTENSION))
            : null;
    }

    /**
     * The path an app names in the body of a request, as a path or as a
     * full address, or null if it lies on another host.
     *
     * @param null|string $host the Host header of the request
     */
    public static function ofHref(string $href, ?string $host): ?string
    {
        $parts = parse_url($href);
        if (false === $parts || !isset($parts['path'])) {
            return null;
        }
        if (isset($parts['host']) && 0 !== strcasecmp($parts['host'], preg_replace('/:\d+$/', '', $host ?? '') ?? '')) {
            return null;
        }

        return self::normalized($parts['path']);
    }
}
