<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\DataAccess\ShardedFileBytes;
use Kcms\Features\Files\Domain\Ports\StoreBytesFailure;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The bytes of the files lie under their node ID in two shard levels, so
 * no directory holds more than a few hundred entries (ADR 040), and an
 * upload replaces a file in one rename.
 *
 * @internal
 *
 * @coversNothing
 */
final class ShardedFileBytesTest extends TestCase
{
    private const string ID = '3f2a9c10-5b7d-4e21-9a0b-0c1d2e3f4a5b';

    private string $directory;

    protected function setUp(): void
    {
        $this->directory = sys_get_temp_dir().'/kcms-files-'.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        if (!is_dir($this->directory)) {
            return;
        }
        $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($this->directory, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($entries as $entry) {
            self::assertInstanceOf(\SplFileInfo::class, $entry);
            $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
        }
        rmdir($this->directory);
    }

    public function testBytesLieInTwoShardLevels(): void
    {
        self::assertSame($this->directory.'/3f/2a/'.self::ID, $this->bytes()->path(self::ID));
    }

    public function testAStoredFileTakesTheUploadsPlace(): void
    {
        $upload = $this->upload('Protokoll');

        self::assertNull($this->bytes()->store(self::ID, $upload));

        self::assertFileDoesNotExist($upload);
        self::assertSame('Protokoll', file_get_contents($this->bytes()->path(self::ID)));
        self::assertFileDoesNotExist($this->bytes()->path(self::ID).'.part');
    }

    public function testStoringAgainReplacesTheBytes(): void
    {
        self::assertNull($this->bytes()->store(self::ID, $this->upload('alt')));
        self::assertNull($this->bytes()->store(self::ID, $this->upload('neu')));

        self::assertSame('neu', file_get_contents($this->bytes()->path(self::ID)));
    }

    public function testAMissingUploadFailsWithoutLeavingAPart(): void
    {
        self::assertSame(StoreBytesFailure::StorageFailed, $this->bytes()->store(self::ID, $this->directory.'/missing'));
        self::assertFileDoesNotExist($this->bytes()->path(self::ID).'.part');
    }

    public function testDeletingRemovesTheBytesAndAcceptsMissingOnes(): void
    {
        self::assertNull($this->bytes()->store(self::ID, $this->upload('weg')));

        self::assertNull($this->bytes()->delete(self::ID));
        self::assertFileDoesNotExist($this->bytes()->path(self::ID));
        self::assertNull($this->bytes()->delete(self::ID));
    }

    public function testFreeSpaceIsKnownBeforeTheDirectoryExists(): void
    {
        self::assertDirectoryDoesNotExist($this->directory);
        self::assertGreaterThan(0, $this->bytes()->freeBytes());
    }

    public function testOnlyGeneratedIdsArePaths(): void
    {
        $this->expectException(Unrecoverable::class);

        $this->bytes()->path('../../config/installation');
    }

    private function bytes(): ShardedFileBytes
    {
        return new ShardedFileBytes($this->directory, new NullLogger());
    }

    private function upload(string $bytes): string
    {
        if (!is_dir($this->directory.'/tmp')) {
            mkdir($this->directory.'/tmp', 0o777, true);
        }
        $path = (string) tempnam($this->directory.'/tmp', 'upload-');
        file_put_contents($path, $bytes);

        return $path;
    }
}
