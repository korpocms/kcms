<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\Internal\CollectionType;
use Kcms\Core\Dav\Internal\DavBody;
use Kcms\Core\Dav\Internal\DavElement;
use Kcms\Core\Dav\Internal\DavPath;
use Kcms\Core\Dav\Internal\DavXml;
use Kcms\Core\Dav\Internal\ParseFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * Reading and writing the XML and the paths below /dav/ (ADR 046).
 *
 * @internal
 *
 * @coversNothing
 */
final class DavXmlTest extends TestCase
{
    #[DataProvider('bodies')]
    public function testBodiesAreRead(string $xml, DavBody $expected): void
    {
        self::assertEquals($expected, DavXml::parse($xml));
    }

    /**
     * @return iterable<string, array{string, DavBody}>
     */
    public static function bodies(): iterable
    {
        yield 'properties' => [
            '<?xml version="1.0"?><propfind xmlns="DAV:"><prop><getetag/><x:odd xmlns:x="urn:x">text</x:odd><getetag/></prop></propfind>',
            new DavBody('{DAV:}propfind', ['{DAV:}getetag', '{urn:x}odd']),
        ];

        yield 'no property' => ['<propfind xmlns="DAV:"><prop/></propfind>', new DavBody('{DAV:}propfind', [])];

        yield 'all properties' => ['<propfind xmlns="DAV:"><allprop/></propfind>', new DavBody('{DAV:}propfind')];

        yield 'names' => ['<propfind xmlns="DAV:"><propname/></propfind>', new DavBody('{DAV:}propfind', namesOnly: true)];

        yield 'hrefs' => [
            "<C:addressbook-multiget xmlns:C=\"urn:ietf:params:xml:ns:carddav\" xmlns=\"DAV:\"><href>\n /dav/a.vcf </href><href/><href>/dav/b.vcf</href></C:addressbook-multiget>",
            new DavBody('{urn:ietf:params:xml:ns:carddav}addressbook-multiget', hrefs: ['/dav/a.vcf', '/dav/b.vcf']),
        ];

        yield 'an empty filter' => [
            '<C:addressbook-query xmlns:C="urn:ietf:params:xml:ns:carddav"><C:filter> </C:filter></C:addressbook-query>',
            new DavBody('{urn:ietf:params:xml:ns:carddav}addressbook-query'),
        ];

        yield 'a filter' => [
            '<C:addressbook-query xmlns:C="urn:ietf:params:xml:ns:carddav"><C:filter><C:prop-filter name="FN"/></C:filter></C:addressbook-query>',
            new DavBody('{urn:ietf:params:xml:ns:carddav}addressbook-query', filter: [new DavElement('{urn:ietf:params:xml:ns:carddav}prop-filter', ['name' => 'FN'])]),
        ];

        yield 'a filter of a calendar' => [
            '<C:calendar-query xmlns:C="urn:ietf:params:xml:ns:caldav"><C:filter> <C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT"><C:time-range start="20270101T000000Z"/></C:comp-filter></C:comp-filter></C:filter></C:calendar-query>',
            new DavBody('{urn:ietf:params:xml:ns:caldav}calendar-query', filter: [
                new DavElement(DavXml::CALDAV.'comp-filter', ['name' => 'VCALENDAR'], [
                    new DavElement(DavXml::CALDAV.'comp-filter', ['name' => 'VEVENT'], [new DavElement(DavXml::CALDAV.'time-range', ['start' => '20270101T000000Z'])]),
                ]),
            ]),
        ];
    }

    #[DataProvider('malformedBodies')]
    public function testMalformedXmlIsRefused(string $xml): void
    {
        $errors = libxml_use_internal_errors();

        self::assertSame(ParseFailure::Malformed, DavXml::parse($xml));
        self::assertSame($errors, libxml_use_internal_errors($errors), 'The error handling of libxml is restored.');
        self::assertSame([], libxml_get_errors());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function malformedBodies(): iterable
    {
        yield 'nothing' => [''];

        yield 'blanks' => ["  \n "];

        yield 'no XML' => ['{"a": 1}'];

        yield 'cut off' => ['<propfind xmlns="DAV:"><prop><getetag/>'];

        yield 'cut off in a tag' => ['<propfind xmlns="DAV:"><pro'];

        yield 'wrong nesting' => ['<propfind xmlns="DAV:"><prop></propfind></prop>'];

        yield 'an undeclared prefix' => ['<d:propfind><d:prop/></d:propfind>'];

        yield 'an undefined entity' => ['<propfind xmlns="DAV:">&secret;</propfind>'];

        yield 'a second root' => ['<propfind xmlns="DAV:"/><propfind xmlns="DAV:"/>'];

        yield 'text after the root' => ['<propfind xmlns="DAV:"/>more'];
    }

    #[DataProvider('documentTypes')]
    public function testADocumentTypeIsRefused(string $xml): void
    {
        self::assertSame(ParseFailure::DocumentType, DavXml::parse($xml));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function documentTypes(): iterable
    {
        yield 'plain' => ['<!DOCTYPE propfind><propfind xmlns="DAV:"/>'];

        yield 'a file' => ['<?xml version="1.0"?><!-- x --><!DOCTYPE p [<!ENTITY f SYSTEM "file:///etc/passwd">]><p>&f;</p>'];

        yield 'nested entities' => ['<!DOCTYPE p [<!ENTITY a "aaaaaaaaaa"><!ENTITY b "&a;&a;&a;&a;&a;&a;&a;&a;&a;&a;">]><p>&b;</p>'];

        yield 'another encoding' => [mb_convert_encoding("\u{FEFF}<?xml version=\"1.0\" encoding=\"UTF-16\"?><!DOCTYPE p><p/>", 'UTF-16BE', 'UTF-8')];
    }

    public function testAMultistatusSeparatesFoundAndUnknownProperties(): void
    {
        $xml = DavXml::multistatus([
            DavXml::properties('/dav/a&b/', ['{DAV:}displayname' => 'Ä < B', '{DAV:}resourcetype' => null], ['{urn:x}odd', '{}none']),
            DavXml::properties('/dav/', [], []),
            DavXml::missing('/dav/x.vcf'),
        ]);

        self::assertXmlStringEqualsXmlString(<<<'XML'
            <d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/">
              <d:response>
                <d:href>/dav/a&amp;b/</d:href>
                <d:propstat><d:prop><d:displayname>Ä &lt; B</d:displayname><d:resourcetype/></d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
                <d:propstat><d:prop><x1:odd xmlns:x1="urn:x"/><none xmlns=""/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
              </d:response>
              <d:response>
                <d:href>/dav/</d:href>
                <d:propstat><d:prop/><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
              </d:response>
              <d:response><d:href>/dav/x.vcf</d:href><d:status>HTTP/1.1 404 Not Found</d:status></d:response>
            </d:multistatus>
            XML, $xml);
    }

    public function testLineBreaksOfAVcardSurviveXml(): void
    {
        $xml = DavXml::multistatus([DavXml::properties('/', ['{DAV:}x' => "A\r\nB\r\n"], [])]);
        $document = new \DOMDocument();
        self::assertTrue($document->loadXML($xml));

        self::assertSame("A\r\nB\r\n", $document->getElementsByTagNameNS('DAV:', 'x')->item(0)?->textContent);
    }

    #[DataProvider('hrefs')]
    public function testAnHrefNamesItsItem(string $href, ?string $itemId): void
    {
        $path = DavPath::ofHref($href, 'Verein.example:8443');

        self::assertSame($itemId, null === $path ? null : DavPath::itemId(CollectionType::addressBook(), '/dav/books/members/', $path));
    }

    /**
     * @return iterable<string, array{string, ?string}>
     */
    public static function hrefs(): iterable
    {
        yield 'a path' => ['/dav/books/members/m-1.vcf', 'm-1'];

        yield 'percent-encoded' => ['/dav/books/members/m%2D1%2Evcf', 'm-1'];

        yield 'a full address' => ['https://verein.example/dav/books/members/m-1.vcf', 'm-1'];

        yield 'a full address with a port' => ['https://verein.example:8443/dav/books/members/m-1.vcf', 'm-1'];

        yield 'another host' => ['https://other.example/dav/books/members/m-1.vcf', null];

        yield 'another book' => ['/dav/books/others/m-1.vcf', null];

        yield 'the book' => ['/dav/books/members/', null];

        yield 'another file' => ['/dav/books/members/m-1.txt', null];

        yield 'no address' => ['http://', null];

        yield 'nothing' => ['', null];
    }

    public function testCollectionsAreFoundWithoutTheirSlash(): void
    {
        $collections = ['/dav/', '/dav/books/'];

        self::assertSame('/dav/books/', DavPath::normalized('/dav/books', $collections));
        self::assertSame('/dav/', DavPath::normalized('/dav/', $collections));
        self::assertSame('/dav/other', DavPath::normalized('/dav/other', $collections));
    }
}
