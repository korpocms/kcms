<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Configuration;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Configuration\PublicApi\ParseInstallationPathsFailure;
use Kcms\Core\Configuration\PublicApi\ParsePathsFileFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class InstallationPathsTest extends TestCase
{
    public function testThePathsFileIsRead(): void
    {
        $paths = InstallationPaths::parsePathsFile(['code' => '/srv/kcms/releases/1.0.0/', 'data' => '/srv/kcms/data', 'release' => '1.0.0']);

        self::assertInstanceOf(InstallationPaths::class, $paths);
        self::assertSame('/srv/kcms/releases/1.0.0', $paths->codeDirectory);
        self::assertSame('/srv/kcms/data/config', $paths->configDirectory());
        self::assertFalse($paths->isDevelopmentRelease());
    }

    #[DataProvider('invalidPathsFiles')]
    public function testInvalidPathsFilesAreRejected(mixed $paths, ParsePathsFileFailure $expected): void
    {
        self::assertSame($expected, InstallationPaths::parsePathsFile($paths));
    }

    /**
     * @return iterable<string, array{mixed, ParsePathsFileFailure}>
     */
    public static function invalidPathsFiles(): iterable
    {
        yield 'no array' => ['/srv/kcms', ParsePathsFileFailure::NotAnArray];

        yield 'no code' => [['data' => '/srv/kcms/data', 'release' => '1.0.0'], ParsePathsFileFailure::MissingCodeEntry];

        yield 'empty data' => [['code' => '/srv/kcms/code', 'data' => '', 'release' => '1.0.0'], ParsePathsFileFailure::MissingDataEntry];

        yield 'release no string' => [['code' => '/srv/kcms/code', 'data' => '/srv/kcms/data', 'release' => 1], ParsePathsFileFailure::MissingReleaseEntry];

        yield 'relative code' => [['code' => 'relative/path', 'data' => '/srv/kcms/data', 'release' => '1.0.0'], ParsePathsFileFailure::InvalidCodeDirectory];

        yield 'data with ..' => [['code' => '/srv/kcms/code', 'data' => '/srv/kcms/../etc', 'release' => '1.0.0'], ParsePathsFileFailure::InvalidDataDirectory];

        yield 'release with slash' => [['code' => '/srv/kcms/code', 'data' => '/srv/kcms/data', 'release' => '../1.0.0'], ParsePathsFileFailure::InvalidReleaseId];
    }

    #[DataProvider('invalidPaths')]
    public function testInvalidPathsAreRejected(string $code, string $data, string $release, ParseInstallationPathsFailure $expected): void
    {
        self::assertSame($expected, InstallationPaths::parse($code, $data, $release));
    }

    /**
     * @return iterable<string, array{string, string, string, ParseInstallationPathsFailure}>
     */
    public static function invalidPaths(): iterable
    {
        yield 'relative code' => ['code', '/srv/kcms/data', '1.0.0', ParseInstallationPathsFailure::InvalidCodeDirectory];

        yield 'code ending in ..' => ['/srv/kcms/..', '/srv/kcms/data', '1.0.0', ParseInstallationPathsFailure::InvalidCodeDirectory];

        yield 'relative data' => ['/srv/kcms/code', 'data', '1.0.0', ParseInstallationPathsFailure::InvalidDataDirectory];

        yield 'empty release' => ['/srv/kcms/code', '/srv/kcms/data', '', ParseInstallationPathsFailure::InvalidReleaseId];
    }
}
