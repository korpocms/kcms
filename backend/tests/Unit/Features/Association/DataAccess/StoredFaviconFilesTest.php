<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\DataAccess;

use Kcms\Features\Association\DataAccess\StoredFaviconFiles;
use Kcms\Features\Association\Domain\Model\Favicon;
use Kcms\Features\Association\Domain\Ports\FindFaviconFailure;
use Kcms\Features\Association\Domain\Ports\WriteFaviconFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Association\Fixtures\Png;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The favicon on disk: which files are taken, and that they replace the
 * stored one whole.
 *
 * @internal
 *
 * @coversNothing
 */
final class StoredFaviconFilesTest extends TestCase
{
    private TemporaryDirectory $data;

    private StoredFaviconFiles $files;

    protected function setUp(): void
    {
        $this->data = new TemporaryDirectory();
        mkdir($this->data->path);
        // Not there yet, as on a new installation.
        $this->files = new StoredFaviconFiles($this->data->path.'/association', new NullLogger());
    }

    protected function tearDown(): void
    {
        $this->data->remove();
    }

    public function testAWrittenFaviconIsFound(): void
    {
        self::assertSame(FindFaviconFailure::NotSet, $this->files->find());

        $png = Png::of(256, 256);
        $written = $this->files->write($this->source($png));

        self::assertEquals(new Favicon($this->data->path.'/association/favicon.png', hash('sha256', $png)), $written);
        self::assertEquals($written, $this->files->find());
        self::assertSame(['favicon.png'], array_values(array_diff((array) scandir($this->data->path.'/association'), ['.', '..'])));
    }

    public function testANewFaviconReplacesTheOldOne(): void
    {
        self::assertInstanceOf(Favicon::class, $this->files->write($this->source(Png::of(32, 32))));
        self::assertInstanceOf(Favicon::class, $this->files->write($this->source(Png::of(64, 64))));

        self::assertSame(Png::of(64, 64), file_get_contents($this->data->path.'/association/favicon.png'));
    }

    #[DataProvider('refusedFiles')]
    public function testARefusedFileLeavesTheStoredFavicon(string $bytes, WriteFaviconFailure $expected): void
    {
        $stored = $this->files->write($this->source(Png::of(32, 32)));

        self::assertSame($expected, $this->files->write($this->source($bytes)));
        self::assertEquals($stored, $this->files->find());
    }

    /**
     * @return iterable<string, array{string, WriteFaviconFailure}>
     */
    public static function refusedFiles(): iterable
    {
        yield 'nothing' => ['', WriteFaviconFailure::NotPng];

        yield 'text' => ['<svg xmlns="http://www.w3.org/2000/svg"/>', WriteFaviconFailure::NotPng];

        yield 'another image' => ["GIF89a\x10\x00\x10\x00\x00\x00\x00;", WriteFaviconFailure::NotPng];

        yield 'only the signature' => [substr(Png::of(32, 32), 0, 8), WriteFaviconFailure::NotPng];

        yield 'no pixels' => [Png::of(0, 0), WriteFaviconFailure::NotPng];

        yield 'not square' => [Png::of(64, 32), WriteFaviconFailure::NotSquare];

        yield 'too many pixels' => [Png::of(257, 257), WriteFaviconFailure::TooManyPixels];

        yield 'too many bytes' => [Png::of(32, 32).str_repeat("\0", 200 * 1024), WriteFaviconFailure::TooManyBytes];
    }

    public function testADirectoryThatCannotBeWrittenIsAFailure(): void
    {
        file_put_contents($this->data->path.'/association', 'a file in the place of the directory');

        self::assertSame(WriteFaviconFailure::StorageFailed, $this->files->write($this->source(Png::of(32, 32))));
    }

    public function testADeletedFaviconIsGone(): void
    {
        self::assertInstanceOf(Favicon::class, $this->files->write($this->source(Png::of(32, 32))));

        self::assertNull($this->files->delete());
        self::assertSame(FindFaviconFailure::NotSet, $this->files->find());
        self::assertNull($this->files->delete());
    }

    private function source(string $bytes): string
    {
        $path = $this->data->path.'/upload';
        file_put_contents($path, $bytes);

        return $path;
    }
}
