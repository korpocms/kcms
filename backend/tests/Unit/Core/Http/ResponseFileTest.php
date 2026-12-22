<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ResponseFileTest extends TestCase
{
    private const string ETAG = 'f-1-20261222T101500';

    private string $path;

    protected function setUp(): void
    {
        $path = tempnam(sys_get_temp_dir(), 'kcms-file-');
        self::assertIsString($path);
        $this->path = $path;
        // 200 000 bytes: more than one chunk of the stream.
        file_put_contents($this->path, str_repeat('0123456789', 20000));
    }

    protected function tearDown(): void
    {
        @unlink($this->path);
    }

    public function testAFileIsStreamedWhole(): void
    {
        $response = $this->file(new Request('GET', '/content/files/f-1/Bericht.pdf'));

        self::assertSame(200, $response->status);
        self::assertSame('application/pdf', $response->header('Content-Type'));
        self::assertSame('200000', $response->header('Content-Length'));
        self::assertSame('bytes', $response->header('Accept-Ranges'));
        self::assertSame('"'.self::ETAG.'"', $response->header('ETag'));
        self::assertSame('private', $response->header('Cache-Control'));
        self::assertSame('nosniff', $response->header('X-Content-Type-Options'));
        self::assertNull($response->header('Content-Range'));
        self::assertSame('', $response->body);
        self::assertSame(file_get_contents($this->path), self::sent($response));
    }

    public function testHeadSendsTheHeadersWithoutTheBody(): void
    {
        $response = $this->file(new Request('HEAD', '/content/files/f-1/Bericht.pdf'));

        self::assertSame(200, $response->status);
        self::assertSame('200000', $response->header('Content-Length'));
        self::assertSame('', self::sent($response, withBody: false));
    }

    public function testAMatchingEntityTagIsAnsweredWithNotModified(): void
    {
        foreach (['"'.self::ETAG.'"', 'W/"'.self::ETAG.'"', '"other", "'.self::ETAG.'"', '*'] as $ifNoneMatch) {
            $response = $this->file(new Request('GET', '/content/files/f-1/Bericht.pdf', ['if-none-match' => $ifNoneMatch]));

            self::assertSame(304, $response->status, $ifNoneMatch);
            self::assertSame('"'.self::ETAG.'"', $response->header('ETag'));
            self::assertNull($response->file);
            self::assertNull($response->header('Content-Length'));
            self::assertSame('', self::sent($response));
        }

        self::assertSame(200, $this->file(new Request('GET', '/', ['if-none-match' => '"stale"']))->status);
    }

    /**
     * @param array{int, int} $bytes first and last byte
     */
    #[DataProvider('ranges')]
    public function testASingleRangeIsAnsweredWithPartialContent(string $range, array $bytes): void
    {
        $response = $this->file(new Request('GET', '/', ['range' => $range]));

        [$first, $last] = $bytes;
        self::assertSame(206, $response->status);
        self::assertSame(sprintf('bytes %d-%d/200000', $first, $last), $response->header('Content-Range'));
        self::assertSame((string) ($last - $first + 1), $response->header('Content-Length'));
        self::assertSame(substr((string) file_get_contents($this->path), $first, $last - $first + 1), self::sent($response));
    }

    /**
     * @return iterable<string, array{string, array{int, int}}>
     */
    public static function ranges(): iterable
    {
        yield 'first bytes' => ['bytes=0-99', [0, 99]];

        yield 'from an offset to the end' => ['bytes=199990-', [199990, 199999]];

        yield 'last bytes' => ['bytes=-10', [199990, 199999]];

        yield 'beyond the end' => ['bytes=150000-999999', [150000, 199999]];

        yield 'suffix longer than the file' => ['bytes=-999999', [0, 199999]];

        yield 'across chunks' => ['bytes=65530-131080', [65530, 131080]];
    }

    #[DataProvider('ignoredRanges')]
    public function testRangesThatCannotBeServedGetTheWholeFile(string $range, ?string $ifRange): void
    {
        $headers = ['range' => $range];
        if (null !== $ifRange) {
            $headers['if-range'] = $ifRange;
        }

        $response = $this->file(new Request('GET', '/', $headers));

        self::assertSame(200, $response->status);
        self::assertSame('200000', $response->header('Content-Length'));
    }

    /**
     * @return iterable<string, array{string, null|string}>
     */
    public static function ignoredRanges(): iterable
    {
        yield 'several ranges' => ['bytes=0-9,20-29', null];

        yield 'other unit' => ['items=0-9', null];

        yield 'last before first' => ['bytes=20-10', null];

        yield 'no numbers' => ['bytes=-', null];

        yield 'changed file' => ['bytes=0-9', '"older"'];

        yield 'date' => ['bytes=0-9', 'Tue, 22 Dec 2026 10:15:00 GMT'];
    }

    public function testAMatchingIfRangeKeepsTheRange(): void
    {
        $response = $this->file(new Request('GET', '/', ['range' => 'bytes=0-9', 'if-range' => '"'.self::ETAG.'"']));

        self::assertSame(206, $response->status);
    }

    public function testARangeOutsideTheFileIsNotSatisfiable(): void
    {
        foreach (['bytes=200000-', 'bytes=999999-1000000', 'bytes=-0'] as $range) {
            $response = $this->file(new Request('GET', '/', ['range' => $range]));

            self::assertSame(416, $response->status, $range);
            self::assertSame('bytes */200000', $response->header('Content-Range'));
            self::assertSame('', self::sent($response));
        }
    }

    public function testInlineFilesRunInASandbox(): void
    {
        $inline = $this->file(new Request('GET', '/'), FileDisposition::Inline);
        $attachment = $this->file(new Request('GET', '/'), FileDisposition::Attachment);

        self::assertSame('sandbox', $inline->header('Content-Security-Policy'));
        self::assertStringStartsWith('inline; ', (string) $inline->header('Content-Disposition'));
        self::assertNull($attachment->header('Content-Security-Policy'));
        self::assertStringStartsWith('attachment; ', (string) $attachment->header('Content-Disposition'));
        self::assertSame('nosniff', $attachment->header('X-Content-Type-Options'));
    }

    #[DataProvider('downloadNames')]
    public function testTheDownloadNameKeepsItsUtf8Characters(string $name, string $disposition): void
    {
        $response = Response::file($this->path, 'application/octet-stream', $name, FileDisposition::Attachment, self::ETAG, new Request('GET', '/'));

        self::assertSame($disposition, $response->header('Content-Disposition'));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function downloadNames(): iterable
    {
        yield 'ASCII' => ['Haushalt 2026.xlsx', 'attachment; filename="Haushalt 2026.xlsx"; filename*=UTF-8\'\'Haushalt%202026.xlsx'];

        yield 'umlauts' => ['Bär.pdf', 'attachment; filename="B__r.pdf"; filename*=UTF-8\'\'B%C3%A4r.pdf'];

        yield 'quotes and separators' => ['a"b;c%d\e.txt', 'attachment; filename="a_b_c_d_e.txt"; filename*=UTF-8\'\'a%22b%3Bc%25d%5Ce.txt'];

        yield 'no ASCII letter' => ['日本', 'attachment; filename="download"; filename*=UTF-8\'\'%E6%97%A5%E6%9C%AC'];
    }

    public function testHeadersAddedLaterKeepTheFile(): void
    {
        $response = $this->file(new Request('GET', '/'))->withHeader('X-Correlation-Id', 'c-1');

        self::assertSame(file_get_contents($this->path), self::sent($response));
    }

    public function testAnEmptyFileIsSent(): void
    {
        file_put_contents($this->path, '');

        $whole = $this->file(new Request('GET', '/'));
        $range = $this->file(new Request('GET', '/', ['range' => 'bytes=0-']));

        self::assertSame([200, '0', ''], [$whole->status, $whole->header('Content-Length'), self::sent($whole)]);
        self::assertSame(416, $range->status);
    }

    public function testAMissingFileIsNotFound(): void
    {
        unlink($this->path);

        self::assertSame(404, $this->file(new Request('GET', '/'))->status);
    }

    public function testEntityTagsAreUnquotedVisibleAscii(): void
    {
        $this->expectException(Unrecoverable::class);

        Response::file($this->path, 'text/plain', 'a.txt', FileDisposition::Attachment, 'a"b', new Request('GET', '/'));
    }

    private function file(Request $request, FileDisposition $disposition = FileDisposition::Inline): Response
    {
        return Response::file($this->path, 'application/pdf', 'Bericht.pdf', $disposition, self::ETAG, $request);
    }

    /**
     * The body the response sends. The stream flushes each chunk, so the
     * buffer collects every chunk that passes through it.
     */
    private static function sent(Response $response, bool $withBody = true): string
    {
        $output = '';
        ob_start(static function (string $chunk) use (&$output): string {
            $output .= $chunk;

            return '';
        });

        try {
            $response->send($withBody);
        } finally {
            ob_end_flush();
        }

        return $output;
    }
}
