<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\InstanceOrigin;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class InstanceOriginTest extends TestCase
{
    #[DataProvider('origins')]
    public function testOriginsAreNormalized(string $origin, ?string $normalized): void
    {
        self::assertSame($normalized, InstanceOrigin::normalize($origin));
    }

    /**
     * @return iterable<string, array{string, ?string}>
     */
    public static function origins(): iterable
    {
        yield 'unchanged' => ['https://verein.example', 'https://verein.example'];

        yield 'case and default port' => ['HTTPS://Verein.Example:443', 'https://verein.example'];

        yield 'default http port' => ['http://verein.example:80/', 'http://verein.example'];

        yield 'other port' => ['http://localhost:5173', 'http://localhost:5173'];

        yield 'IPv6' => ['http://[::1]:8080', 'http://[::1]:8080'];

        yield 'path' => ['https://verein.example/app', null];

        yield 'query' => ['https://verein.example?x=1', null];

        yield 'other scheme' => ['ftp://verein.example', null];

        yield 'opaque' => ['null', null];
    }

    public function testOnlyTheLocalMachineIsLocal(): void
    {
        self::assertTrue(InstanceOrigin::isLocal('http://localhost:5173'));
        self::assertTrue(InstanceOrigin::isLocal('http://127.0.0.1'));
        self::assertTrue(InstanceOrigin::isLocal('http://[::1]:8080'));
        self::assertFalse(InstanceOrigin::isLocal('http://localhost.verein.example'));
        self::assertFalse(InstanceOrigin::isLocal('https://verein.example'));
    }
}
