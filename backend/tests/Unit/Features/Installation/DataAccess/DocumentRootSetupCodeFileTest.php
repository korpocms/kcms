<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\DataAccess;

use Kcms\Features\Installation\DataAccess\DocumentRootSetupCodeFile;
use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Ports\WriteSetupCodeFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tools\Architecture\Runtime\PhpProcess;
use Kcms\Tools\Architecture\Runtime\StreamWrapperProbe;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class DocumentRootSetupCodeFileTest extends TestCase
{
    private TemporaryDirectory $directory;

    private DocumentRootSetupCodeFile $file;

    protected function setUp(): void
    {
        $this->directory = new TemporaryDirectory();
        mkdir($this->directory->path);
        $this->file = new DocumentRootSetupCodeFile($this->directory->path, dirname(__DIR__, 5).'/bootstrap.php', new NullLogger());
    }

    protected function tearDown(): void
    {
        $this->directory->remove();
    }

    public function testTheCodeIsWrittenReadAndDeleted(): void
    {
        self::assertNull($this->file->read());

        self::assertNull($this->file->write(self::code()));

        self::assertSame('ABCD-EFGH-JKMN', $this->file->read()?->value);
        self::assertFileExists($this->path());

        self::assertNull($this->file->delete());

        self::assertNull($this->file->read());
        self::assertFileDoesNotExist($this->path());
    }

    public function testAFileWithoutAValidCodeHoldsNoCode(): void
    {
        file_put_contents($this->path(), "<?php\n\nreturn 'changed by hand';\n");

        self::assertNull($this->file->read());
    }

    public function testRequestedOverHttpTheFileOutputsNothing(): void
    {
        self::assertNull($this->file->write(self::code()));

        $process = PhpProcess::run($this->path(), [], $this->directory->path);

        self::assertSame('', $process->output.$process->errors);
    }

    public function testTheFileRemovesTheUrlWrappersLikeAFrontController(): void
    {
        self::assertNull($this->file->write(self::code()));

        self::assertSame([], StreamWrapperProbe::urlWrappersAfter($this->path()), 'ARCH-12 runs every PHP file in public/.');
    }

    public function testAnUnwritableDirectoryIsReported(): void
    {
        $file = new DocumentRootSetupCodeFile($this->directory->path.'/missing', dirname(__DIR__, 5).'/bootstrap.php', new NullLogger());

        self::assertSame(WriteSetupCodeFailure::TemporaryFileNotWritten, $file->write(self::code()));
    }

    private static function code(): SetupCode
    {
        $code = SetupCode::parse('ABCD-EFGH-JKMN');
        self::assertInstanceOf(SetupCode::class, $code);

        return $code;
    }

    private function path(): string
    {
        return $this->directory->path.'/'.DocumentRootSetupCodeFile::NAME;
    }
}
