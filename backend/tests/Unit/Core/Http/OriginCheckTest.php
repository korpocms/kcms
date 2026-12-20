<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Request;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class OriginCheckTest extends TestCase
{
    private const array ORIGINS = ['https://verein.example', 'http://localhost:5173'];

    #[DataProvider('requests')]
    public function testOnlyRequestsFromTheInstanceMayChangeState(string $method, ?string $origin, bool $allowed): void
    {
        $headers = ['host' => 'verein.example'];
        if (null !== $origin) {
            $headers['origin'] = $origin;
        }

        self::assertSame($allowed, new OriginCheck(self::ORIGINS)->allows(new Request($method, '/api/v1/a.b', $headers)));
    }

    /**
     * @return iterable<string, array{string, null|string, bool}>
     */
    public static function requests(): iterable
    {
        yield 'GET without Origin' => ['GET', null, true];

        yield 'HEAD from elsewhere' => ['HEAD', 'https://evil.example', true];

        yield 'OPTIONS without Origin' => ['OPTIONS', null, true];

        yield 'POST from the instance' => ['POST', 'https://verein.example', true];

        yield 'POST with the default port' => ['POST', 'HTTPS://Verein.Example:443', true];

        yield 'POST from the development origin' => ['POST', 'http://localhost:5173', true];

        yield 'POST without Origin' => ['POST', null, false];

        yield 'POST from elsewhere' => ['POST', 'https://evil.example', false];

        yield 'POST from a subdomain' => ['POST', 'https://evil.verein.example', false];

        yield 'POST over http' => ['POST', 'http://verein.example', false];

        yield 'POST from another port' => ['POST', 'http://localhost:5174', false];

        yield 'POST from an opaque origin' => ['POST', 'null', false];

        yield 'DELETE from elsewhere' => ['DELETE', 'https://evil.example', false];
    }

    public function testWithoutConfiguredOriginsTheRequestedOriginIsTheOnlyOne(): void
    {
        $check = new OriginCheck([]);
        $request = static fn (string $origin): Request => new Request('POST', '/api/v1/a.b', ['host' => 'localhost:5174', 'origin' => $origin], scheme: 'http');

        self::assertTrue($check->allows($request('http://localhost:5174')));
        self::assertFalse($check->allows($request('http://localhost:5173')));
        self::assertFalse($check->allows($request('https://evil.example')));
        self::assertFalse($check->allows(new Request('POST', '/api/v1/a.b', ['origin' => 'http://localhost'])));
    }
}
