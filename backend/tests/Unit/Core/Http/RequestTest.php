<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\MultipartJsonFailure;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\UploadedFile;
use Kcms\Core\Http\PublicApi\UploadedFileFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * PHP fills $_POST and $_FILES only for real uploads and is_uploaded_file()
 * accepts only files it stored itself, so these tests build multipart
 * requests from fields and FormFile fixtures, as Request::fromGlobals()
 * does from what PHP parsed.
 *
 * @internal
 *
 * @coversNothing
 */
final class RequestTest extends TestCase
{
    public function testLinksThatNeedHttpsKeepPlainHttpOnlyOnTheOwnMachine(): void
    {
        $cases = [
            ['https', 'verein.example', false, 'https://verein.example'],
            ['http', 'verein.example', false, 'https://verein.example'],
            ['http', 'localhost:5173', true, 'http://localhost:5173'],
            ['http', '127.0.0.1:8080', true, 'http://127.0.0.1:8080'],
            ['http', '[::1]', true, 'http://[::1]'],
            ['http', 'kcms.localhost', true, 'http://kcms.localhost'],
            ['https', 'localhost', true, 'https://localhost'],
            ['http', 'localhost.verein.example', false, 'https://localhost.verein.example'],
        ];
        foreach ($cases as [$scheme, $host, $local, $origin]) {
            $request = new Request('GET', '/', ['host' => $host], scheme: $scheme);

            self::assertSame([$local, $origin], [$request->isLocalHost(), $request->secureOrigin()], $scheme.'://'.$host);
        }
        self::assertNull(new Request('GET', '/')->secureOrigin());
    }

    public function testQueryParametersAreFoundWithOrWithoutAValue(): void
    {
        self::assertTrue(new Request('GET', '/content/files/x/a.pdf', query: 'download')->hasQueryParameter('download'));
        self::assertTrue(new Request('GET', '/content/files/x/a.pdf', query: 'v=2&download=1')->hasQueryParameter('download'));
        self::assertTrue(new Request('GET', '/', query: 'down%6Coad')->hasQueryParameter('download'), 'Names are decoded.');
        self::assertFalse(new Request('GET', '/', query: 'downloads&x=download')->hasQueryParameter('download'));
        self::assertFalse(new Request('GET', '/')->hasQueryParameter('download'));
    }

    public function testAnUploadedFileIsRead(): void
    {
        $request = self::multipart(files: ['file' => new FormFile('Haushalt 2026.xlsx', '/tmp/phpA1b2C3', 4096)]);

        self::assertEquals(new UploadedFile('Haushalt 2026.xlsx', '/tmp/phpA1b2C3', 4096), $request->uploadedFile('file'));
        self::assertSame(UploadedFileFailure::Missing, $request->uploadedFile('other'));
    }

    #[DataProvider('uploadErrors')]
    public function testUploadErrorsOfPhpBecomeFailures(int $error, UploadedFileFailure $failure): void
    {
        $request = self::multipart(files: ['file' => new FormFile('a.pdf', '', 0, $error)]);

        self::assertSame($failure, $request->uploadedFile('file'));
    }

    /**
     * @return iterable<string, array{int, UploadedFileFailure}>
     */
    public static function uploadErrors(): iterable
    {
        yield 'larger than upload_max_filesize' => [UPLOAD_ERR_INI_SIZE, UploadedFileFailure::TooLarge];

        yield 'larger than MAX_FILE_SIZE' => [UPLOAD_ERR_FORM_SIZE, UploadedFileFailure::TooLarge];

        yield 'broken off' => [UPLOAD_ERR_PARTIAL, UploadedFileFailure::Partial];

        yield 'no file chosen' => [UPLOAD_ERR_NO_FILE, UploadedFileFailure::Missing];

        yield 'no temporary directory' => [UPLOAD_ERR_NO_TMP_DIR, UploadedFileFailure::Failed];

        yield 'disk full' => [UPLOAD_ERR_CANT_WRITE, UploadedFileFailure::Failed];

        yield 'stopped by an extension' => [UPLOAD_ERR_EXTENSION, UploadedFileFailure::Failed];

        yield 'unknown error' => [99, UploadedFileFailure::Failed];
    }

    public function testARequestAbovePostMaxSizeIsTooLarge(): void
    {
        $request = self::multipart(tooLarge: true);

        self::assertSame(UploadedFileFailure::TooLarge, $request->uploadedFile('file'));
        self::assertSame(MultipartJsonFailure::TooLarge, $request->multipartJson('meta'));
    }

    public function testOnlyMultipartRequestsCarryUploads(): void
    {
        $request = new Request('POST', '/api/v1/files.upload', ['content-type' => 'application/json'], '{}', formFields: ['meta' => '{}'], formFiles: ['file' => new FormFile('a.pdf', '/tmp/x', 1)]);

        self::assertFalse($request->isMultipart());
        self::assertSame(UploadedFileFailure::NotMultipart, $request->uploadedFile('file'));
        self::assertSame(MultipartJsonFailure::NotMultipart, $request->multipartJson('meta'));
        self::assertTrue(self::multipart()->isMultipart());
    }

    public function testAFormFieldIsReadAsJsonObject(): void
    {
        $request = self::multipart(fields: [
            'meta' => '{"directoryId":"d-1","onConflict":"ask"}',
            'empty' => '',
            'broken' => '{"directoryId":',
            'list' => '["d-1"]',
        ]);

        self::assertSame(['directoryId' => 'd-1', 'onConflict' => 'ask'], $request->multipartJson('meta'));
        self::assertSame(MultipartJsonFailure::InvalidJson, $request->multipartJson('empty'));
        self::assertSame(MultipartJsonFailure::InvalidJson, $request->multipartJson('broken'));
        self::assertSame(MultipartJsonFailure::NotAnObject, $request->multipartJson('list'));
        self::assertSame(MultipartJsonFailure::Missing, $request->multipartJson('other'));
    }

    /**
     * @param array<string, string>   $fields
     * @param array<string, FormFile> $files
     */
    private static function multipart(array $fields = [], array $files = [], bool $tooLarge = false): Request
    {
        return new Request(
            'POST',
            '/api/v1/files.upload',
            ['content-type' => 'multipart/form-data; boundary=----kcms'],
            formFields: $fields,
            formFiles: $files,
            multipartTooLarge: $tooLarge,
        );
    }
}
