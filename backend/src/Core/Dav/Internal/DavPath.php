<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

/**
 * The paths below /dav/ (ADR 046). Collections end with a slash in every
 * answer, but are found without it too.
 */
final class DavPath
{
    public const string ROOT = '/dav/';

    public const string PRINCIPAL = '/dav/me/';

    private function __construct() {}

    /**
     * The path of a request, decoded and with the slash of a collection.
     *
     * @param list<string> $collections the paths of all collections
     */
    public static function normalized(string $path, array $collections): string
    {
        $decoded = rawurldecode($path);

        return in_array($decoded.'/', $collections, true) ? $decoded.'/' : $decoded;
    }

    public static function ofCollection(CollectionType $type, string $name): string
    {
        return $type->home.rawurlencode($name).'/';
    }

    /**
     * @param string $collection the path of the collection
     */
    public static function ofItem(CollectionType $type, string $collection, string $id): string
    {
        return $collection.rawurlencode($id).$type->extension;
    }

    /**
     * The ID of the item of the collection that has the decoded path, or
     * null if it is no path of an item there.
     *
     * @param string $collection the path of the collection
     */
    public static function itemId(CollectionType $type, string $collection, string $path): ?string
    {
        return str_starts_with($path, $collection) && str_ends_with($path, $type->extension)
            ? substr($path, strlen($collection), -strlen($type->extension))
            : null;
    }

    /**
     * The decoded path an app names in the body of a request, as a path
     * or as a full address, or null if it lies on another host.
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

        return rawurldecode($parts['path']);
    }
}
