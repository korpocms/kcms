<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\Cookie;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Http\PublicApi\SameSite;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class CookieTest extends TestCase
{
    public function testTheSessionCookieHasTheHardenedDefaults(): void
    {
        $cookie = new Cookie('__Host-kcms-session', 'abc123', maxAge: 3600);

        self::assertSame('__Host-kcms-session=abc123; Max-Age=3600; Path=/; Secure; HttpOnly; SameSite=Lax', $cookie->headerValue());
    }

    public function testHostPrefixedCookiesNeedSecureAndTheRootPath(): void
    {
        foreach ([
            static fn () => new Cookie('__Host-a', 'v', secure: false),
            static fn () => new Cookie('__Host-a', 'v', path: '/app/'),
            static fn () => new Cookie('__Host-a', 'v', domain: 'verein.example'),
            static fn () => new Cookie('__Secure-a', 'v', secure: false),
            static fn () => new Cookie('a', 'v', secure: false, sameSite: SameSite::None),
        ] as $index => $create) {
            try {
                $create();
                self::fail(sprintf('Cookie %d was accepted.', $index));
            } catch (Unrecoverable) {
                $this->addToAssertionCount(1);
            }
        }
    }

    public function testValuesThatCouldInjectAttributesAreRefused(): void
    {
        $this->expectException(Unrecoverable::class);

        new Cookie('a', 'v; Domain=evil.example');
    }

    public function testAnExpiredCookieDeletesIt(): void
    {
        self::assertSame('__Host-kcms-session=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax', Cookie::expired('__Host-kcms-session')->headerValue());
    }

    public function testResponsesSetSeveralCookies(): void
    {
        $response = Response::json([])->withCookie(new Cookie('__Host-a', '1'))->withCookie(new Cookie('__Host-b', '2'));

        $cookies = array_values(array_filter($response->headers, static fn (array $header): bool => 'Set-Cookie' === $header[0]));

        self::assertCount(2, $cookies);
    }

    public function testRequestCookiesAreReadByTheirExactName(): void
    {
        $request = new Request('GET', '/', ['cookie' => 'theme=dark; __Host-kcms-session=abc=; other.name=x']);

        self::assertSame('abc=', $request->cookie('__Host-kcms-session'));
        self::assertSame('x', $request->cookie('other.name'));
        self::assertNull($request->cookie('kcms-session'));
    }
}
