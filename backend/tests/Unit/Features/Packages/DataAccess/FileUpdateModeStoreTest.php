<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\Packages\DataAccess\FileUpdateModeStore;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateModeStoreFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class FileUpdateModeStoreTest extends TestCase
{
    private TemporaryDirectory $temporary;

    private ConfigurationStore $configuration;

    protected function setUp(): void
    {
        $this->temporary = new TemporaryDirectory();
        $this->configuration = new ConfigurationStore($this->temporary->path);
    }

    protected function tearDown(): void
    {
        $this->temporary->remove();
    }

    public function testWithoutAFileUpdatesAreAutomatic(): void
    {
        self::assertSame(UpdateMode::Automatic, $this->read());
    }

    public function testTheStoredModeIsRead(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'manual']));

        self::assertSame(UpdateMode::Manual, $this->read());
    }

    public function testAnUnknownModeIsInvalid(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'sometimes']));

        self::assertSame(ReadUpdateModeFailure::FileInvalid, $this->read());
    }

    public function testASavedModeIsReadBack(): void
    {
        foreach ([UpdateMode::Manual, UpdateMode::Automatic] as $mode) {
            self::assertNull($this->store()->save($mode));
            self::assertSame($mode, $this->read());
        }
    }

    #[DataProvider('invalidFiles')]
    public function testSavingRepairsAnInvalidFile(string $contents): void
    {
        mkdir($this->temporary->path, 0o700, true);
        file_put_contents($this->temporary->path.'/updates.php', $contents);
        self::assertSame(ReadUpdateModeFailure::FileInvalid, $this->read());

        self::assertNull($this->store()->save(UpdateMode::Manual));

        self::assertSame(UpdateMode::Manual, $this->read());
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function invalidFiles(): iterable
    {
        yield 'no array' => ['<?php return ['];

        yield 'an unknown mode' => ["<?php return ['mode' => 'sometimes'];"];
    }

    public function testAModeThatCannotBeWrittenIsAFailure(): void
    {
        // A file where the directory belongs.
        file_put_contents($this->temporary->path, '');

        self::assertSame(SaveUpdateModeStoreFailure::FileNotWritten, $this->store()->save(UpdateMode::Manual));
        unlink($this->temporary->path);
    }

    private function read(): ReadUpdateModeFailure|UpdateMode
    {
        return $this->store()->read();
    }

    private function store(): FileUpdateModeStore
    {
        return new FileUpdateModeStore($this->configuration, new NullLogger());
    }
}
