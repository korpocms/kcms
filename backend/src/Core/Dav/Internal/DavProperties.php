<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

/**
 * The properties of the resources below /dav/, by name. No resource has
 * a sync-token, because KCMS keeps no table of changes (ADR 046).
 *
 * @phpstan-import-type Value from DavXml
 */
final class DavProperties
{
    /** The properties of RFC 4918, the only ones allprop has to name. */
    private const array BASIC = [
        DavXml::DAV.'resourcetype',
        DavXml::DAV.'displayname',
        DavXml::DAV.'getetag',
        DavXml::DAV.'getcontenttype',
        DavXml::DAV.'getcontentlength',
    ];

    private function __construct() {}

    /**
     * The response of the resource with the properties the body asks for.
     *
     * @param array<string, Value> $properties all properties of the resource
     *
     * @return array<string, mixed>
     */
    public static function response(string $href, array $properties, DavBody $body): array
    {
        if ($body->namesOnly) {
            return DavXml::properties($href, array_fill_keys(array_keys($properties), null), []);
        }
        if (null === $body->properties) {
            return DavXml::properties($href, array_intersect_key($properties, array_flip(self::BASIC)), []);
        }

        return DavXml::properties(
            $href,
            array_intersect_key($properties, array_flip($body->properties)),
            array_values(array_diff($body->properties, array_keys($properties))),
        );
    }

    /**
     * @return array<string, Value>
     */
    public static function ofRoot(?string $accountName): array
    {
        return self::collection($accountName ?? 'KCMS', []);
    }

    /**
     * @param list<CollectionType> $types every type with a home
     *
     * @return array<string, Value>
     */
    public static function ofPrincipal(?string $accountName, array $types): array
    {
        $properties = [
            ...self::collection($accountName ?? 'KCMS', [DavXml::DAV.'principal' => null]),
            DavXml::DAV.'principal-URL' => self::href(DavPath::PRINCIPAL),
        ];
        foreach ($types as $type) {
            $properties[$type->homeSet] = self::href($type->home);
        }

        return $properties;
    }

    /**
     * @return array<string, Value>
     */
    public static function ofHome(CollectionType $type): array
    {
        return [...self::collection($type->homeName, []), DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL)];
    }

    /**
     * @param string $version changes when an item is added, changed, or removed
     *
     * @return array<string, Value>
     */
    public static function ofCollection(CollectionType $type, string $displayName, string $version): array
    {
        return [
            ...self::collection($displayName, [$type->resourceType => null]),
            DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL),
            DavXml::DAV.'supported-report-set' => array_map(
                static fn (string $report): array => ['name' => DavXml::DAV.'supported-report', 'value' => [DavXml::DAV.'report' => [$report => null]]],
                [$type->multiget, $type->query],
            ),
            ...$type->formats,
            DavXml::CALENDARSERVER.'getctag' => $version,
        ];
    }

    /**
     * @return array<string, Value>
     */
    public static function ofItem(CollectionType $type, string $etag, string $data): array
    {
        return [
            ...self::common(null),
            DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL),
            DavXml::DAV.'getetag' => $etag,
            DavXml::DAV.'getcontenttype' => $type->contentType,
            DavXml::DAV.'getcontentlength' => (string) strlen($data),
        ];
    }

    /**
     * @param array<string, null> $types the types besides collection
     *
     * @return array<string, Value>
     */
    private static function collection(string $name, array $types): array
    {
        return [...self::common([DavXml::DAV.'collection' => null, ...$types]), DavXml::DAV.'displayname' => $name];
    }

    /**
     * @param Value $resourceType
     *
     * @return array<string, Value>
     */
    private static function common(array|string|null $resourceType): array
    {
        return [
            DavXml::DAV.'resourcetype' => $resourceType,
            DavXml::DAV.'current-user-principal' => self::href(DavPath::PRINCIPAL),
            DavXml::DAV.'current-user-privilege-set' => [DavXml::DAV.'privilege' => [DavXml::DAV.'read' => null]],
            DavXml::DAV.'supported-report-set' => null,
        ];
    }

    /**
     * @return array<string, string>
     */
    private static function href(string $path): array
    {
        return [DavXml::DAV.'href' => $path];
    }
}
