<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

/**
 * Everything the protocol does differently for one kind of collection.
 * Names of elements and properties are in Clark notation.
 *
 * @phpstan-import-type Value from DavXml
 */
final readonly class CollectionType
{
    /**
     * @param string               $compliance      the token of the DAV header
     * @param string               $home            the path of the collection that lists those of this type
     * @param string               $homeName        the name of the home
     * @param string               $homeSet         the property of the principal that leads to the home
     * @param string               $resourceType    the resource type besides collection
     * @param string               $multiget        the report that loads the items an app names
     * @param string               $query           the report that lists all items
     * @param string               $supportedFilter the condition a query with a filter does not meet
     * @param array<string, Value> $formats         the property that names the formats of the items
     * @param string               $data            the property with the content of an item
     * @param string               $contentType     the media type of an item
     * @param string               $extension       the end of the path of an item
     */
    private function __construct(
        public string $compliance,
        public string $home,
        public string $homeName,
        public string $homeSet,
        public string $resourceType,
        public string $multiget,
        public string $query,
        public string $supportedFilter,
        public array $formats,
        public string $data,
        public string $contentType,
        public string $extension,
    ) {}

    public static function addressBook(): self
    {
        return new self(
            compliance: 'addressbook',
            home: DavPath::ROOT.'books/',
            homeName: 'Adressbücher',
            homeSet: DavXml::CARDDAV.'addressbook-home-set',
            resourceType: DavXml::CARDDAV.'addressbook',
            multiget: DavXml::CARDDAV.'addressbook-multiget',
            query: DavXml::CARDDAV.'addressbook-query',
            supportedFilter: DavXml::CARDDAV.'supported-filter',
            formats: [DavXml::CARDDAV.'supported-address-data' => [
                ['name' => DavXml::CARDDAV.'address-data-type', 'attributes' => ['content-type' => 'text/vcard', 'version' => '3.0']],
            ]],
            data: DavXml::CARDDAV.'address-data',
            contentType: 'text/vcard; charset=utf-8',
            extension: '.vcf',
        );
    }
}
