<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\Request;
use PHPUnit\Framework\TestCase;

/**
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
}
