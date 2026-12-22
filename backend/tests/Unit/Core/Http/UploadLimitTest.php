<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Http;

use Kcms\Core\Http\PublicApi\UploadLimit;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class UploadLimitTest extends TestCase
{
    #[DataProvider('settings')]
    public function testTheSmallerSettingLimitsUploads(string $uploadMaxFilesize, string $postMaxSize, int $limit): void
    {
        self::assertSame($limit, UploadLimit::of($uploadMaxFilesize, $postMaxSize));
    }

    /**
     * @return iterable<string, array{string, string, int}>
     */
    public static function settings(): iterable
    {
        yield 'PHP defaults' => ['2M', '8M', 2 * 1024 * 1024];

        yield 'smaller request limit' => ['64M', '32M', 32 * 1024 * 1024];

        yield 'bytes and kilobytes' => ['1048576', '2048k', 1048576];

        yield 'gigabytes' => ['1G', '2G', 1024 * 1024 * 1024];

        yield 'no request limit' => ['16M', '0', 16 * 1024 * 1024];

        yield 'no file allowed' => ['0', '8M', 0];
    }

    public function testThisRuntimeHasALimit(): void
    {
        self::assertGreaterThanOrEqual(0, UploadLimit::current());
    }
}
