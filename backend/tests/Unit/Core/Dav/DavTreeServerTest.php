<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\ChildrenFailure;
use Kcms\Core\Dav\PublicApi\DavNode;
use Kcms\Core\Dav\PublicApi\DavTreeServer;
use Kcms\Core\Dav\PublicApi\FindNodeFailure;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The answers of a read-only tree of files (ADR 052) with fixed nodes. The
 * integration test FilesWebDavTest covers the Dateiablage.
 *
 * @internal
 *
 * @coversNothing
 */
final class DavTreeServerTest extends TestCase
{
    private const string ROOT = '/dav/files/';

    private const string NAMES = '<propfind xmlns="DAV:"><prop><displayname/></prop></propfind>';

    private string $file;

    protected function setUp(): void
    {
        $this->file = (string) tempnam(sys_get_temp_dir(), 'kcms-tree-');
        file_put_contents($this->file, '0123456789');
    }

    protected function tearDown(): void
    {
        unlink($this->file);
    }

    public function testDepthDecidesWhetherChildrenAreListed(): void
    {
        self::assertSame([self::ROOT], self::hrefs($this->answer('PROPFIND', self::ROOT, depth: '0')));
        self::assertSame([self::ROOT, self::ROOT.'F%C3%BCxe%20%26%20S%C3%B6hne/', self::ROOT.'plan.pdf'], self::hrefs($this->answer('PROPFIND', self::ROOT)));
        self::assertSame([self::ROOT.'plan.pdf'], self::hrefs($this->answer('PROPFIND', self::ROOT.'plan.pdf')), 'A file has no children.');
        foreach (['infinity', null, '2'] as $depth) {
            $refused = $this->answer('PROPFIND', self::ROOT, depth: $depth);
            self::assertSame(403, $refused->status);
            self::assertStringContainsString('propfind-finite-depth', $refused->body);
        }
    }

    public function testNamesAreDecodedAndEncodedPerSegment(): void
    {
        $directory = self::ROOT.'F%C3%BCxe%20%26%20S%C3%B6hne/';
        $listing = $this->answer('PROPFIND', $directory, self::NAMES);

        self::assertSame([$directory, $directory.'100%25%20%231%3F.txt'], self::hrefs($listing));
        self::assertStringContainsString('<d:displayname>Füxe &amp; Söhne</d:displayname>', $listing->body);

        $tree = $this->tree();
        new DavTreeServer(self::ROOT, $tree)->respond(new Request('GET', self::ROOT.'a%2Fb/c%252Fd'));
        self::assertSame([['a/b', 'c%2Fd']], $tree->asked, 'An encoded slash separates no names, and a name is decoded once.');
    }

    public function testACollectionIsFoundWithoutItsSlashButAFileNotWithOne(): void
    {
        self::assertSame([self::ROOT], self::hrefs($this->answer('PROPFIND', '/dav/files', depth: '0')));
        self::assertSame([self::ROOT.'F%C3%BCxe%20%26%20S%C3%B6hne/'], self::hrefs($this->answer('PROPFIND', self::ROOT.'F%C3%BCxe%20&%20S%C3%B6hne', depth: '0')));
        self::assertSame(404, $this->answer('PROPFIND', self::ROOT.'plan.pdf/')->status);
        self::assertSame(404, $this->answer('GET', self::ROOT.'plan.pdf/')->status);
    }

    #[DataProvider('impossiblePaths')]
    public function testAPathWithAnEmptyOrRelativeNameIsNotFound(string $path): void
    {
        $tree = $this->tree();
        foreach (['GET', 'PROPFIND'] as $method) {
            self::assertSame(404, new DavTreeServer(self::ROOT, $tree)->respond(new Request($method, $path, ['depth' => '0']))->status);
        }
        self::assertSame([], $tree->asked);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function impossiblePaths(): iterable
    {
        yield 'only a slash' => ['/dav/files//'];

        yield 'an empty name' => ['/dav/files//plan.pdf'];

        yield 'two slashes at the end' => ['/dav/files/a//'];

        yield 'a dot' => ['/dav/files/./plan.pdf'];

        yield 'the parent' => ['/dav/files/../me/'];

        yield 'the encoded parent' => ['/dav/files/%2E%2e/me/'];

        yield 'another path' => ['/dav/filesystem'];
    }

    public function testThePropertiesOfAFile(): void
    {
        $response = $this->answer('PROPFIND', self::ROOT.'plan.pdf', <<<'XML'
            <propfind xmlns="DAV:"><prop>
              <resourcetype/><displayname/><getcontentlength/><getcontenttype/><getlastmodified/><getetag/><quota-available-bytes/>
            </prop></propfind>
            XML, '0');

        self::assertSame([207, 'application/xml; charset=utf-8', 'private, no-store'], [$response->status, $response->header('Content-Type'), $response->header('Cache-Control')]);
        self::assertXmlStringEqualsXmlString(<<<'XML'
            <d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/"><d:response>
              <d:href>/dav/files/plan.pdf</d:href>
              <d:propstat><d:prop>
                <d:resourcetype/>
                <d:displayname>plan.pdf</d:displayname>
                <d:getlastmodified>Thu, 31 Dec 2026 23:30:00 GMT</d:getlastmodified>
                <d:getcontentlength>10</d:getcontentlength>
                <d:getcontenttype>application/pdf</d:getcontenttype>
                <d:getetag>"v1"</d:getetag>
              </d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
              <d:propstat><d:prop><d:quota-available-bytes/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
            </d:response></d:multistatus>
            XML, $response->body);
    }

    public function testADirectoryHasNoPropertiesOfAFile(): void
    {
        $all = $this->answer('PROPFIND', self::ROOT, depth: '0');
        self::assertStringContainsString('<d:resourcetype><d:collection/></d:resourcetype>', self::compact($all));
        self::assertStringContainsString('<d:displayname>Ablage</d:displayname>', $all->body);
        foreach (['getcontentlength', 'getcontenttype', 'getetag', 'getlastmodified'] as $property) {
            self::assertStringNotContainsString($property, $all->body);
        }

        $names = $this->answer('PROPFIND', self::ROOT.'plan.pdf', '<propfind xmlns="DAV:"><propname/></propfind>');
        self::assertStringContainsString('<d:getlastmodified/>', $names->body);
        self::assertStringNotContainsString('GMT', $names->body);
    }

    public function testANameThatXmlCannotHoldKeepsTheListingReadable(): void
    {
        $tree = new FakeTree(["a\u{FFFF}b" => new DavNode('n', "a\u{FFFF}b", true)]);
        $response = new DavTreeServer(self::ROOT, $tree)->respond(new Request('PROPFIND', self::ROOT, ['depth' => '1']));

        self::assertTrue(new \DOMDocument()->loadXML($response->body));
        self::assertStringContainsString('<d:displayname>ab</d:displayname>', $response->body);
        self::assertStringContainsString('/dav/files/a%EF%BF%BFb/', $response->body);
    }

    public function testAFileIsSentWithItsRangesAndConditions(): void
    {
        $path = self::ROOT.'plan.pdf';
        $whole = $this->answer('GET', $path);
        self::assertSame([200, '"v1"', '10', 'application/pdf', 'private', '1, 3'], [$whole->status, $whole->header('ETag'), $whole->header('Content-Length'), $whole->header('Content-Type'), $whole->header('Cache-Control'), $whole->header('DAV')]);
        self::assertStringStartsWith('attachment;', (string) $whole->header('Content-Disposition'));
        self::assertSame(200, $this->answer('HEAD', $path)->status);

        $part = $this->answer('GET', $path, headers: ['range' => 'bytes=2-4']);
        self::assertSame([206, 'bytes 2-4/10', '3'], [$part->status, $part->header('Content-Range'), $part->header('Content-Length')]);
        self::assertSame(416, $this->answer('GET', $path, headers: ['range' => 'bytes=10-'])->status);
        self::assertSame(304, $this->answer('GET', $path, headers: ['if-none-match' => '"v1"'])->status);
    }

    public function testADirectoryIsNoDownload(): void
    {
        foreach (['GET', 'HEAD'] as $method) {
            $response = $this->answer($method, self::ROOT);
            self::assertSame([405, 'OPTIONS, PROPFIND'], [$response->status, $response->header('Allow')]);
        }
    }

    public function testFailuresAreNeverAnEmptyDirectory(): void
    {
        foreach ([[FindNodeFailure::NotFound, 404], [FindNodeFailure::NotPermitted, 403], [FindNodeFailure::ReadFailed, 500]] as [$failure, $status]) {
            $server = new DavTreeServer(self::ROOT, new FakeTree([], findFailure: $failure));
            foreach (['GET', 'HEAD', 'PROPFIND'] as $method) {
                self::assertSame($status, $server->respond(new Request($method, self::ROOT, ['depth' => '1']))->status);
            }
        }
        foreach ([[ChildrenFailure::NotFound, 404], [ChildrenFailure::ReadFailed, 500]] as [$failure, $status]) {
            $server = new DavTreeServer(self::ROOT, new FakeTree([], childrenFailure: $failure));
            self::assertSame($status, $server->respond(new Request('PROPFIND', self::ROOT, ['depth' => '1']))->status);
            self::assertSame(207, $server->respond(new Request('PROPFIND', self::ROOT, ['depth' => '0']))->status);
        }
    }

    public function testEveryOtherMethodIsRefused(): void
    {
        $tree = $this->tree();
        foreach (['PUT', 'DELETE', 'MKCOL', 'MOVE', 'COPY', 'LOCK', 'UNLOCK', 'PROPPATCH', 'POST', 'REPORT'] as $method) {
            $response = new DavTreeServer(self::ROOT, $tree)->respond(new Request($method, self::ROOT.'plan.pdf'));
            self::assertSame(403, $response->status, $method);
            self::assertStringContainsString('need-privileges', $response->body);
        }
        self::assertSame([], $tree->asked);
    }

    public function testNeitherLockingNorReportsAreOffered(): void
    {
        $options = DavTreeServer::options();

        self::assertSame([200, '1, 3', 'OPTIONS, GET, HEAD, PROPFIND'], [$options->status, $options->header('DAV'), $options->header('Allow')]);
    }

    public function testAMalformedBodyIsRefused(): void
    {
        self::assertSame(400, $this->answer('PROPFIND', self::ROOT, '<propfind')->status);
        self::assertSame(400, $this->answer('PROPFIND', self::ROOT, '<!DOCTYPE a [<!ENTITY b "c">]><propfind xmlns="DAV:"/>')->status);
    }

    /**
     * @param array<string, string> $headers
     */
    private function answer(string $method, string $path, string $body = '', ?string $depth = '1', array $headers = []): Response
    {
        return new DavTreeServer(self::ROOT, $this->tree())->respond(new Request($method, $path, [...(null === $depth ? [] : ['depth' => $depth]), ...$headers], $body));
    }

    private function tree(): FakeTree
    {
        // Half past midnight in Berlin is still the day before in GMT.
        $changedAt = new \DateTimeImmutable('2027-01-01 00:30:00', new \DateTimeZone('Europe/Berlin'));

        return new FakeTree([
            'Füxe & Söhne' => new DavNode('d-1', 'Füxe & Söhne', true, $changedAt),
            'Füxe & Söhne/100% #1?.txt' => new DavNode('f-1', '100% #1?.txt', false, $changedAt, 0, 'text/plain', 'v0'),
            'plan.pdf' => new DavNode('f-2', 'plan.pdf', false, $changedAt, 10, 'application/pdf', 'v1'),
        ], $this->file);
    }

    private static function compact(Response $response): string
    {
        return preg_replace('/>\s+</', '><', $response->body) ?? '';
    }

    /**
     * @return list<string> the resources of a multistatus
     */
    private static function hrefs(Response $response): array
    {
        self::assertSame(207, $response->status, $response->body);
        preg_match_all('#<d:response>\s*<d:href>([^<]*)</d:href>#', $response->body, $matches);

        return $matches[1];
    }
}
