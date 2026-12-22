<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\Installation\DataAccess\FileSetupRecordStore;
use Kcms\Features\Installation\Domain\Model\SetupClaim;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Ports\LockSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\ReadSetupRecordFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class FileSetupRecordStoreTest extends TestCase
{
    private TemporaryDirectory $directory;

    private FileSetupRecordStore $store;

    protected function setUp(): void
    {
        $this->directory = new TemporaryDirectory();
        $config = $this->directory->path.'/config';
        $this->store = new FileSetupRecordStore(new ConfigurationStore($config), $config, new NullLogger());
    }

    protected function tearDown(): void
    {
        $this->directory->remove();
    }

    public function testWithoutAFileTheSetupHasJustStarted(): void
    {
        self::assertEquals(new SetupRecord(), $this->store->read());
    }

    public function testARecordSurvivesTheRoundTrip(): void
    {
        $record = new SetupRecord(
            SetupProgress::Migrated,
            new SetupClaim(str_repeat('a', 64), str_repeat('b', 64)),
            3,
            new \DateTimeImmutable('2026-12-21T12:00:00+00:00'),
        );

        self::assertNull($this->store->exclusively(fn () => $this->store->write($record)));

        self::assertEquals($record, $this->store->read());
        self::assertFileExists($this->directory->path.'/config/installation.php');
    }

    public function testTheLockIsReentrant(): void
    {
        $inner = null;
        $outer = $this->store->exclusively(function () use (&$inner): string {
            $inner = $this->store->exclusively(static fn (): string => 'inner');

            return 'outer';
        });

        self::assertSame('outer', $outer);
        self::assertSame('inner', $inner);
    }

    public function testAnInvalidFileIsReported(): void
    {
        self::assertNull(new ConfigurationStore($this->directory->path.'/config')->write('installation', ['progress' => 'finished']));

        self::assertSame(ReadSetupRecordFailure::FileInvalid, $this->store->read());
    }

    public function testAMalformedFileIsReported(): void
    {
        mkdir($this->directory->path.'/config', 0o777, true);
        file_put_contents($this->directory->path.'/config/installation.php', "<?php\n\nreturn strtolower('X');\n");

        self::assertSame(ReadSetupRecordFailure::FileInvalid, $this->store->read());
    }

    public function testAnUncreatableDirectoryIsReported(): void
    {
        mkdir($this->directory->path);
        touch($this->directory->path.'/file');
        $store = new FileSetupRecordStore(new ConfigurationStore($this->directory->path.'/file/config'), $this->directory->path.'/file/config', new NullLogger());

        self::assertSame(LockSetupRecordFailure::DirectoryNotCreated, $store->exclusively(static fn (): int => 1));
    }
}
