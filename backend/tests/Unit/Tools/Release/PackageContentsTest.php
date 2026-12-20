<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Tools\Release;

use Kcms\Tools\Release\PackageContents;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PackageContentsTest extends TestCase
{
    private string $directory;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-contents-'.bin2hex(random_bytes(6));
        mkdir($this->directory);
    }

    protected function tearDown(): void
    {
        foreach (glob($this->directory.'/*') ?: [] as $entry) {
            is_dir($entry) ? rmdir($entry) : unlink($entry);
        }
        rmdir($this->directory);
    }

    public function testAcceptsRuntimeDirectories(): void
    {
        mkdir($this->directory.'/backend');
        mkdir($this->directory.'/public');

        self::assertSame([], PackageContents::problems($this->directory));
    }

    public function testRefusesToolsDirectory(): void
    {
        mkdir($this->directory.'/public');
        mkdir($this->directory.'/tools');

        self::assertSame(['tools/ is publisher tooling and must not be packaged'], PackageContents::problems($this->directory));
    }

    public function testRefusesToolsFile(): void
    {
        touch($this->directory.'/tools');

        self::assertCount(1, PackageContents::problems($this->directory));
    }

    public function testRejectsMissingDirectory(): void
    {
        $this->expectException(\InvalidArgumentException::class);

        PackageContents::problems($this->directory.'/missing');
    }
}
