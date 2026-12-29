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
    public function testIfNoneMatchNamesTheEntityTag(): void
    {
        foreach (['"a"' => true, 'W/"a"' => true, '"b", "a"' => true, '*' => true, '"b"' => false, 'a' => false, '' => false] as $header => $matches) {
            self::assertSame($matches, new Request('GET', '/', ['if-none-match' => $header])->matchesEntityTag('"a"'), $header);
        }
        self::assertFalse(new Request('GET', '/')->matchesEntityTag('"a"'));
    }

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

    #[DataProvider('authorizationHeaders')]
    public function testTheBasicPasswordIsRead(?string $header, ?string $password): void
    {
        self::assertSame($password, new Request('GET', '/dav/', null === $header ? [] : ['authorization' => $header])->basicPassword());
    }

    /**
     * @return iterable<string, array{null|string, null|string}>
     */
    public static function authorizationHeaders(): iterable
    {
        yield 'username and password' => ['Basic '.base64_encode('u:secret'), 'secret'];

        yield 'colons in the password' => ['Basic '.base64_encode('u:a:b:'), 'a:b:'];

        yield 'UTF-8' => ['Basic '.base64_encode('ü:pässwort'), 'pässwort'];

        yield 'no username' => ['Basic '.base64_encode(':secret'), 'secret'];

        yield 'empty password' => ['Basic '.base64_encode('u:'), ''];

        yield 'another case of the scheme' => ['bASIC  '.base64_encode('u:secret'), 'secret'];

        yield 'no header' => [null, null];

        yield 'empty header' => ['', null];

        yield 'another scheme' => ['Bearer '.base64_encode('u:secret'), null];

        yield 'no credentials' => ['Basic', null];

        yield 'no Base64' => ['Basic u:secret', null];

        yield 'no colon' => ['Basic '.base64_encode('secret'), null];
    }

    /**
     * @param array<string, string> $server
     */
    #[DataProvider('authorizationVariables')]
    public function testTheAuthorizationHeaderIsFoundUnderEveryNameOfTheServer(array $server, ?string $password): void
    {
        $previous = $_SERVER;
        $_SERVER = ['REQUEST_METHOD' => 'GET', 'REQUEST_URI' => '/dav/', ...$server];

        try {
            $request = Request::fromGlobals();
        } finally {
            $_SERVER = $previous;
        }

        self::assertSame($password, $request->basicPassword());
    }

    /**
     * @return iterable<string, array{array<string, string>, null|string}>
     */
    public static function authorizationVariables(): iterable
    {
        $header = 'Basic '.base64_encode('u:a:b');

        yield 'passed on by the server' => [['HTTP_AUTHORIZATION' => $header], 'a:b'];

        yield 'after an internal redirect' => [['REDIRECT_HTTP_AUTHORIZATION' => $header], 'a:b'];

        yield 'after two internal redirects' => [['REDIRECT_REDIRECT_HTTP_AUTHORIZATION' => $header], 'a:b'];

        yield 'an empty variable first' => [['HTTP_AUTHORIZATION' => '', 'REDIRECT_HTTP_AUTHORIZATION' => $header], 'a:b'];

        yield 'parsed by PHP' => [['PHP_AUTH_USER' => 'u', 'PHP_AUTH_PW' => 'a:b'], 'a:b'];

        yield 'only a username' => [['PHP_AUTH_USER' => 'u'], null];

        yield 'nothing' => [[], null];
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

    public function testTheFieldsOfAPlainFormAreRead(): void
    {
        $form = static fn (string $body, string $type = 'application/x-www-form-urlencoded'): Request => new Request('POST', '/', ['content-type' => $type], $body);

        self::assertSame(
            ['name' => 'Jörg & Söhne', 'a.b[]' => "x\r\ny", 'leer' => '', 'nackt' => '', 'kaputt' => '?'],
            $form('name=alt&name=J%C3%B6rg+%26+S%C3%B6hne&a.b%5B%5D=x%0D%0Ay&leer=&nackt&kaputt=%FF')->urlEncodedFields(),
        );
        self::assertSame(['a' => 'b=c'], $form('a=b=c', 'Application/X-WWW-Form-Urlencoded; charset=utf-8')->urlEncodedFields());
        self::assertSame([], $form('a=b', 'text/plain')->urlEncodedFields());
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
