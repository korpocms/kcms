<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Xml;

use Kcms\Features\Members\Presentation\Dav\Cards\AddressBook;
use Kcms\Features\Members\Presentation\Dav\Cards\ContactCard;

/**
 * The properties of the resources of contacts sync, by name. No resource
 * has a sync-token, because KCMS keeps no table of changes (ADR 046).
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
    public static function ofRoot(?string $associationName): array
    {
        return self::collection($associationName ?? 'KCMS', []);
    }

    /**
     * @return array<string, Value>
     */
    public static function ofPrincipal(?string $associationName): array
    {
        return [
            ...self::collection($associationName ?? 'KCMS', [DavXml::DAV.'principal' => null]),
            DavXml::DAV.'principal-URL' => self::href(DavPath::PRINCIPAL),
            DavXml::CARDDAV.'addressbook-home-set' => self::href(DavPath::HOME),
        ];
    }

    /**
     * @return array<string, Value>
     */
    public static function ofHome(): array
    {
        return [...self::collection('Adressbücher', []), DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL)];
    }

    /**
     * @return array<string, Value>
     */
    public static function ofBook(AddressBook $book, ?string $associationName): array
    {
        return [
            // Apps show this name in their list of address books, where
            // a plain "Mitglieder" says nothing about whose members.
            ...self::collection($associationName ?? 'Mitglieder', [DavXml::CARDDAV.'addressbook' => null]),
            DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL),
            DavXml::DAV.'supported-report-set' => array_map(
                static fn (string $report): array => ['name' => DavXml::DAV.'supported-report', 'value' => [DavXml::DAV.'report' => [$report => null]]],
                [DavXml::CARDDAV.'addressbook-multiget', DavXml::CARDDAV.'addressbook-query'],
            ),
            DavXml::CARDDAV.'supported-address-data' => [
                ['name' => DavXml::CARDDAV.'address-data-type', 'attributes' => ['content-type' => 'text/vcard', 'version' => '3.0']],
            ],
            DavXml::CALENDARSERVER.'getctag' => $book->version,
        ];
    }

    /**
     * @return array<string, Value>
     */
    public static function ofCard(ContactCard $card): array
    {
        return [
            ...self::common(null),
            DavXml::DAV.'owner' => self::href(DavPath::PRINCIPAL),
            DavXml::DAV.'getetag' => $card->etag,
            DavXml::DAV.'getcontenttype' => ContactCard::CONTENT_TYPE,
            DavXml::DAV.'getcontentlength' => (string) strlen($card->vcard),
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
