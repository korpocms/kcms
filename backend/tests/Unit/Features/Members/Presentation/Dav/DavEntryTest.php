<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Presentation\Dav;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Dav\DavEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The answers of contacts sync (ADR 046) that need no database: those for
 * a principal without the permission, whose address book is empty, and
 * those when the database is unreachable. The integration test
 * ContactsSyncTest covers the ones with contacts.
 *
 * @internal
 *
 * @coversNothing
 */
final class DavEntryTest extends TestCase
{
    private const string BOOK = '/dav/books/members/';

    private const string LISTING = '<propfind xmlns="DAV:"><prop><getetag/></prop></propfind>';

    private const string QUERY = '<C:addressbook-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop></C:addressbook-query>';

    private const string MULTIGET = '<C:addressbook-multiget xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop><href>/dav/books/members/m-1.vcf</href></C:addressbook-multiget>';

    public function testWithoutThePermissionTheAddressBookIsEmptyButFound(): void
    {
        $home = $this->denied('PROPFIND', '/dav/books/', '<propfind xmlns="DAV:"><prop><resourcetype/></prop></propfind>');
        self::assertSame(207, $home->status);
        self::assertSame(['/dav/books/', self::BOOK], self::hrefs($home));

        $listing = $this->denied('PROPFIND', self::BOOK, self::LISTING);
        self::assertSame(207, $listing->status);
        self::assertSame([self::BOOK], self::hrefs($listing));

        $query = $this->denied('REPORT', self::BOOK, self::QUERY);
        self::assertSame(207, $query->status);
        self::assertSame([], self::hrefs($query));

        $multiget = $this->denied('REPORT', self::BOOK, self::MULTIGET);
        self::assertSame(207, $multiget->status);
        self::assertStringContainsString('HTTP/1.1 404 Not Found', $multiget->body);
        self::assertStringNotContainsString('HTTP/1.1 200 OK', $multiget->body);

        self::assertSame(404, $this->denied('GET', self::BOOK.'m-1.vcf')->status);
    }

    public function testAFailureIsNeverAnEmptyAddressBook(): void
    {
        $unreachable = $this->entry(['members.contacts.sync']);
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

    public function testTheRootLeadsToThePrincipalAndTheAddressBooks(): void
    {
        self::assertSame(['/dav/', '/dav/me/', '/dav/books/'], self::hrefs($this->denied('PROPFIND', '/dav')));
        self::assertSame(['/dav/'], self::hrefs($this->denied('PROPFIND', '/dav/', depth: '0')));
        self::assertSame(['/dav/me/'], self::hrefs($this->denied('PROPFIND', '/dav/me')));
        self::assertSame(['/dav/books/'], self::hrefs($this->denied('PROPFIND', '/dav/books', depth: '0')));
    }

    public function testThePropertiesOfTheAddressBook(): void
    {
        $response = $this->denied('PROPFIND', self::BOOK, <<<'XML'
            <d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:carddav" xmlns:cs="http://calendarserver.org/ns/"><d:prop>
              <d:resourcetype/><d:displayname/><d:current-user-principal/><d:owner/><d:supported-report-set/>
              <d:current-user-privilege-set/><c:supported-address-data/><d:sync-token/><c:address-data/>
            </d:prop></d:propfind>
            XML, '0');

        self::assertSame(207, $response->status);
        self::assertSame('application/xml; charset=utf-8', $response->header('Content-Type'));
        self::assertXmlStringEqualsXmlString(<<<'XML'
            <d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cs="http://calendarserver.org/ns/"><d:response>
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

    public function testTheAccountAndTheAddressBookCarryTheNameOfTheAssociation(): void
    {
        $entry = $this->entry([], 'K.St.V. Beispiel');
        $displayName = '<d:propfind xmlns:d="DAV:"><d:prop><d:displayname/></d:prop></d:propfind>';

        foreach (['/dav/', '/dav/me/', self::BOOK] as $path) {
            $response = $entry->respond(new Request('PROPFIND', $path, ['depth' => '0'], $displayName));
            self::assertStringContainsString('<d:displayname>K.St.V. Beispiel</d:displayname>', $response->body, $path);
        }
    }

    public function testAllPropertiesAndTheirNames(): void
    {
        $all = $this->denied('PROPFIND', '/dav/me/', '<propfind xmlns="DAV:"><allprop/></propfind>');
        self::assertSame($all->body, $this->denied('PROPFIND', '/dav/me/')->body, 'An empty body asks for all properties.');
        self::assertStringContainsString('<d:displayname>KCMS</d:displayname>', $all->body);

        $names = $this->denied('PROPFIND', '/dav/me/', '<propfind xmlns="DAV:"><propname/></propfind>');
        self::assertStringContainsString('<card:addressbook-home-set/>', $names->body);
        self::assertStringNotContainsString('KCMS', $names->body);
    }

    public function testListingsNeedAFiniteDepth(): void
    {
        foreach (['infinity', null, '2'] as $depth) {
            $response = $this->denied('PROPFIND', self::BOOK, self::LISTING, $depth);

            self::assertSame(403, $response->status);
            self::assertStringContainsString('<d:propfind-finite-depth/>', $response->body);
        }
    }

    public function testUnknownPathsAreNotFound(): void
    {
        foreach (['/dav/other/', '/dav/books/others/', '/dav/books/members/m-1.txt', '/dav/books/members/m-1.vcf', '/dav//'] as $path) {
            self::assertSame(404, $this->denied('PROPFIND', $path)->status, $path);
            self::assertSame(404, $this->denied('GET', $path)->status, $path);
        }
        self::assertSame(404, $this->denied('REPORT', '/dav/books/others/', self::QUERY)->status);
    }

    public function testCollectionsHaveNoContent(): void
    {
        $response = $this->denied('GET', self::BOOK);

        self::assertSame(405, $response->status);
        self::assertSame('OPTIONS, PROPFIND, REPORT', $response->header('Allow'));
    }

    #[DataProvider('refusedReports')]
    public function testOtherReportsAreRefused(string $path, string $body, string $condition): void
    {
        $response = $this->denied('REPORT', $path, $body);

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
            self::assertSame(400, $this->denied($method, self::BOOK, '<propfind')->status);
            self::assertSame(400, $this->denied($method, self::BOOK, '<!DOCTYPE propfind><propfind xmlns="DAV:"/>')->status);
            self::assertSame(413, $this->entry([])->respond(new Request($method, self::BOOK, ['depth' => '1'], bodyTooLarge: true))->status);
        }
        self::assertSame(400, $this->denied('REPORT', self::BOOK)->status);
        self::assertSame(400, $this->denied('PROPFIND', self::BOOK, self::QUERY)->status);
    }

    public function testNothingCanBeWritten(): void
    {
        foreach (['PUT', 'DELETE', 'PROPPATCH', 'MKCOL', 'MOVE', 'COPY', 'POST', 'PATCH', 'LOCK', 'UNLOCK', 'ACL'] as $method) {
            $response = $this->denied($method, self::BOOK."m \xFF.vcf", 'BEGIN:VCARD');

            self::assertSame(403, $response->status, $method);
            self::assertXmlStringEqualsXmlString(
                '<d:error xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cs="http://calendarserver.org/ns/"><d:need-privileges><d:resource><d:href>/dav/books/members/m%20%FF.vcf</d:href><d:privilege><d:write/></d:privilege></d:resource></d:need-privileges></d:error>',
                $response->body,
            );
        }
    }

    public function testEveryAnswerTellsTheProtocolAndIsNotStored(): void
    {
        foreach ([['PROPFIND', '/dav/'], ['PROPFIND', '/dav/other/'], ['GET', self::BOOK], ['PUT', self::BOOK], ['REPORT', self::BOOK], ['OPTIONS', self::BOOK]] as [$method, $path]) {
            $response = $this->denied($method, $path);

            self::assertSame('1, 3, addressbook', $response->header('DAV'));
            self::assertSame('private, no-store', $response->header('Cache-Control'));
        }
    }

    private function denied(string $method, string $path, string $body = '', ?string $depth = '1'): Response
    {
        return $this->entry([])->respond(new Request($method, $path, null === $depth ? [] : ['depth' => $depth], $body));
    }

    /**
     * @param list<string> $permissions
     */
    private function entry(array $permissions, ?string $associationName = null): DavEntry
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new DavEntry(new MembersFacade($persistence, new SystemClock(), $security, new NullLogger()), $associationName);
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
