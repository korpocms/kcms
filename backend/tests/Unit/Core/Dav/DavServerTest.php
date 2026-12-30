<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;
use Kcms\Core\Dav\PublicApi\DavServer;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The answers below /dav/ (ADR 046) for an address book that is empty,
 * cannot be read, or holds cards. The integration test ContactsSyncTest
 * covers the contacts of real members.
 *
 * @internal
 *
 * @coversNothing
 */
final class DavServerTest extends TestCase
{
    private const string BOOK = '/dav/books/members/';

    private const string LISTING = '<propfind xmlns="DAV:"><prop><getetag/></prop></propfind>';

    private const string QUERY = '<C:addressbook-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop></C:addressbook-query>';

    private const string MULTIGET = '<C:addressbook-multiget xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop><href>/dav/books/members/m-1.vcf</href></C:addressbook-multiget>';

    public function testAnEmptyAddressBookIsFound(): void
    {
        $home = $this->answer('PROPFIND', '/dav/books/', '<propfind xmlns="DAV:"><prop><resourcetype/></prop></propfind>');
        self::assertSame(207, $home->status);
        self::assertSame(['/dav/books/', self::BOOK], self::hrefs($home));

        $listing = $this->answer('PROPFIND', self::BOOK, self::LISTING);
        self::assertSame(207, $listing->status);
        self::assertSame([self::BOOK], self::hrefs($listing));

        $query = $this->answer('REPORT', self::BOOK, self::QUERY);
        self::assertSame(207, $query->status);
        self::assertSame([], self::hrefs($query));

        $multiget = $this->answer('REPORT', self::BOOK, self::MULTIGET);
        self::assertSame(207, $multiget->status);
        self::assertStringContainsString('HTTP/1.1 404 Not Found', $multiget->body);
        self::assertStringNotContainsString('HTTP/1.1 200 OK', $multiget->body);

        self::assertSame(404, $this->answer('GET', self::BOOK.'m-1.vcf')->status);
    }

    public function testAFailureIsNeverAnEmptyAddressBook(): void
    {
        $unreachable = self::server(DavCollectionUnavailable::ReadFailed);
        foreach ([
            ['PROPFIND', '/dav/books/', self::LISTING],
            ['PROPFIND', self::BOOK, self::LISTING],
            ['PROPFIND', self::BOOK, ''],
            ['PROPFIND', self::BOOK.'m-1.vcf', self::LISTING],
            ['REPORT', self::BOOK, self::QUERY],
            ['REPORT', self::BOOK, self::MULTIGET],
            ['GET', self::BOOK.'m-1.vcf', ''],
            ['HEAD', self::BOOK.'m-1.vcf', ''],
        ] as [$method, $path, $body]) {
            $response = $unreachable->respond(new Request($method, $path, ['depth' => '1'], $body));

            self::assertSame(500, $response->status, $method.' '.$path);
            self::assertStringNotContainsString('multistatus', $response->body);
        }
    }

    public function testTheRootAndThePrincipalReadNoItems(): void
    {
        $unreachable = self::server(DavCollectionUnavailable::ReadFailed);
        foreach (['/dav/', '/dav/me/'] as $path) {
            self::assertSame(207, $unreachable->respond(new Request('PROPFIND', $path, ['depth' => '1']))->status, $path);
        }
        self::assertSame(200, $unreachable->respond(new Request('OPTIONS', self::BOOK))->status);
    }

    public function testTheHomeAnswers500EvenWithoutItsAddressBooks(): void
    {
        $response = self::server(DavCollectionUnavailable::ReadFailed)->respond(new Request('PROPFIND', '/dav/books/', ['depth' => '0']));

        self::assertSame(500, $response->status);
    }

    public function testItemsAreListedLoadedAndDownloaded(): void
    {
        $anna = new DavItem('m 1', 'BEGIN:VCARD');
        $server = self::server([$anna, new DavItem('m-2', 'Ben')]);
        $path = self::BOOK.'m%201.vcf';

        self::assertSame([self::BOOK, $path, self::BOOK.'m-2.vcf'], self::hrefs($server->respond(new Request('PROPFIND', self::BOOK, ['depth' => '1'], self::LISTING))));
        self::assertSame([$path, self::BOOK.'m-2.vcf'], self::hrefs($server->respond(new Request('REPORT', self::BOOK, [], self::QUERY))));

        $loaded = $server->respond(new Request('REPORT', self::BOOK, [], '<C:addressbook-multiget xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><C:address-data/></prop><href>'.$path.'</href><href>'.$path.'</href></C:addressbook-multiget>'));
        self::assertSame([$path], self::hrefs($loaded), 'The card is named twice, but sent once.');
        self::assertStringContainsString('<card:address-data>BEGIN:VCARD</card:address-data>', $loaded->body);

        $card = $server->respond(new Request('GET', $path));
        self::assertSame([200, 'text/vcard; charset=utf-8', $anna->etag, 'BEGIN:VCARD'], [$card->status, $card->header('Content-Type'), $card->header('ETag'), $card->body]);
        self::assertSame(304, $server->respond(new Request('GET', $path, ['if-none-match' => $anna->etag]))->status);
    }

    public function testTheRootLeadsToThePrincipalAndTheAddressBooks(): void
    {
        self::assertSame(['/dav/', '/dav/me/', '/dav/books/', '/dav/calendars/'], self::hrefs($this->answer('PROPFIND', '/dav')));
        self::assertSame(['/dav/'], self::hrefs($this->answer('PROPFIND', '/dav/', depth: '0')));
        self::assertSame(['/dav/me/'], self::hrefs($this->answer('PROPFIND', '/dav/me')));
        self::assertSame(['/dav/books/'], self::hrefs($this->answer('PROPFIND', '/dav/books', depth: '0')));
    }

    public function testThePropertiesOfTheAddressBook(): void
    {
        $response = $this->answer('PROPFIND', self::BOOK, <<<'XML'
            <d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:carddav" xmlns:cs="http://calendarserver.org/ns/"><d:prop>
              <d:resourcetype/><d:displayname/><d:current-user-principal/><d:owner/><d:supported-report-set/>
              <d:current-user-privilege-set/><c:supported-address-data/><d:sync-token/><c:address-data/>
            </d:prop></d:propfind>
            XML, '0');

        self::assertSame(207, $response->status);
        self::assertSame('application/xml; charset=utf-8', $response->header('Content-Type'));
        self::assertXmlStringEqualsXmlString(<<<'XML'
            <d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/"><d:response>
              <d:href>/dav/books/members/</d:href>
              <d:propstat><d:prop>
                <d:resourcetype><d:collection/><card:addressbook/></d:resourcetype>
                <d:current-user-principal><d:href>/dav/me/</d:href></d:current-user-principal>
                <d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>
                <d:supported-report-set>
                  <d:supported-report><d:report><card:addressbook-multiget/></d:report></d:supported-report>
                  <d:supported-report><d:report><card:addressbook-query/></d:report></d:supported-report>
                </d:supported-report-set>
                <d:displayname>Mitglieder</d:displayname>
                <d:owner><d:href>/dav/me/</d:href></d:owner>
                <card:supported-address-data><card:address-data-type content-type="text/vcard" version="3.0"/></card:supported-address-data>
              </d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
              <d:propstat><d:prop><d:sync-token/><card:address-data/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
            </d:response></d:multistatus>
            XML, $response->body);
    }

    public function testTheAccountAndTheAddressBookCarryTheirNames(): void
    {
        $server = new DavServer('K.St.V. Beispiel', [new FakeAddressBook([], 'Unsere Mitglieder')]);
        $displayName = '<d:propfind xmlns:d="DAV:"><d:prop><d:displayname/></d:prop></d:propfind>';

        foreach (['/dav/' => 'K.St.V. Beispiel', '/dav/me/' => 'K.St.V. Beispiel', self::BOOK => 'Unsere Mitglieder'] as $path => $name) {
            $response = $server->respond(new Request('PROPFIND', $path, ['depth' => '0'], $displayName));
            self::assertStringContainsString('<d:displayname>'.$name.'</d:displayname>', $response->body, $path);
        }
    }

    public function testAllPropertiesAndTheirNames(): void
    {
        $all = $this->answer('PROPFIND', '/dav/me/', '<propfind xmlns="DAV:"><allprop/></propfind>');
        self::assertSame($all->body, $this->answer('PROPFIND', '/dav/me/')->body, 'An empty body asks for all properties.');
        self::assertStringContainsString('<d:displayname>KCMS</d:displayname>', $all->body);

        $names = $this->answer('PROPFIND', '/dav/me/', '<propfind xmlns="DAV:"><propname/></propfind>');
        self::assertStringContainsString('<card:addressbook-home-set/>', $names->body);
        self::assertStringNotContainsString('KCMS', $names->body);
    }

    public function testListingsNeedAFiniteDepth(): void
    {
        foreach (['infinity', null, '2'] as $depth) {
            $response = $this->answer('PROPFIND', self::BOOK, self::LISTING, $depth);

            self::assertSame(403, $response->status);
            self::assertStringContainsString('<d:propfind-finite-depth/>', $response->body);
        }
    }

    public function testUnknownPathsAreNotFound(): void
    {
        foreach (['/dav/other/', '/dav/books/others/', '/dav/books/members/m-1.txt', '/dav/books/members/m-1.vcf', '/dav//'] as $path) {
            self::assertSame(404, $this->answer('PROPFIND', $path)->status, $path);
            self::assertSame(404, $this->answer('GET', $path)->status, $path);
        }
        self::assertSame(404, $this->answer('REPORT', '/dav/books/others/', self::QUERY)->status);
    }

    public function testCollectionsHaveNoContent(): void
    {
        $response = $this->answer('GET', self::BOOK);

        self::assertSame(405, $response->status);
        self::assertSame('OPTIONS, PROPFIND, REPORT', $response->header('Allow'));
    }

    #[DataProvider('refusedReports')]
    public function testOtherReportsAreRefused(string $path, string $body, string $condition): void
    {
        $response = $this->answer('REPORT', $path, $body);

        self::assertSame(403, $response->status);
        self::assertStringContainsString($condition, $response->body);
    }

    /**
     * @return iterable<string, array{string, string, string}>
     */
    public static function refusedReports(): iterable
    {
        yield 'sync-collection' => [self::BOOK, '<sync-collection xmlns="DAV:"><sync-token/><prop><getetag/></prop></sync-collection>', '<d:supported-report/>'];

        yield 'a query of the home' => ['/dav/books/', self::QUERY, '<d:supported-report/>'];

        yield 'a report on a card' => [self::BOOK.'m-1.vcf', self::MULTIGET, '<d:supported-report/>'];

        yield 'a filter' => [
            self::BOOK,
            '<C:addressbook-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop><C:filter><C:prop-filter name="FN"><C:text-match>Anna</C:text-match></C:prop-filter></C:filter></C:addressbook-query>',
            '<card:supported-filter/>',
        ];
    }

    public function testInvalidBodiesAreRefused(): void
    {
        foreach (['PROPFIND', 'REPORT'] as $method) {
            self::assertSame(400, $this->answer($method, self::BOOK, '<propfind')->status);
            self::assertSame(400, $this->answer($method, self::BOOK, '<!DOCTYPE propfind><propfind xmlns="DAV:"/>')->status);
            self::assertSame(413, self::server([])->respond(new Request($method, self::BOOK, ['depth' => '1'], bodyTooLarge: true))->status);
        }
        self::assertSame(400, $this->answer('REPORT', self::BOOK)->status);
        self::assertSame(400, $this->answer('PROPFIND', self::BOOK, self::QUERY)->status);
    }

    public function testNothingCanBeWritten(): void
    {
        foreach (['PUT', 'DELETE', 'PROPPATCH', 'MKCOL', 'MOVE', 'COPY', 'POST', 'PATCH', 'LOCK', 'UNLOCK', 'ACL'] as $method) {
            $response = $this->answer($method, self::BOOK."m \xFF.vcf", 'BEGIN:VCARD');

            self::assertSame(403, $response->status, $method);
            self::assertXmlStringEqualsXmlString(
                '<d:error xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/"><d:need-privileges><d:resource><d:href>/dav/books/members/m%20%FF.vcf</d:href><d:privilege><d:write/></d:privilege></d:resource></d:need-privileges></d:error>',
                $response->body,
            );
        }
    }

    public function testEveryAnswerTellsTheProtocolAndIsNotStored(): void
    {
        foreach ([['PROPFIND', '/dav/'], ['PROPFIND', '/dav/other/'], ['GET', self::BOOK], ['PUT', self::BOOK], ['REPORT', self::BOOK], ['OPTIONS', self::BOOK]] as [$method, $path]) {
            $response = $this->answer($method, $path);

            self::assertSame('1, 3, addressbook, calendar-access', $response->header('DAV'));
            self::assertSame('private, no-store', $response->header('Cache-Control'));
        }
    }

    private function answer(string $method, string $path, string $body = '', ?string $depth = '1'): Response
    {
        return self::server([])->respond(new Request($method, $path, null === $depth ? [] : ['depth' => $depth], $body));
    }

    /**
     * @param DavCollectionUnavailable|list<DavItem> $items
     */
    private static function server(array|DavCollectionUnavailable $items): DavServer
    {
        return new DavServer(null, [new FakeAddressBook($items)]);
    }

    /**
     * @return list<string> the resources of a multistatus
     */
    private static function hrefs(Response $response): array
    {
        self::assertSame(1, preg_match('/^<\?xml/', $response->body), $response->body);
        preg_match_all('#<d:response>\s*<d:href>([^<]*)</d:href>#', $response->body, $matches);

        return $matches[1];
    }
}
