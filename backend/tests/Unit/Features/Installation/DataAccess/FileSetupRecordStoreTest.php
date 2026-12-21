<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Features\Installation\DataAccess\FileSetupRecordStore;
use Kcms\Features\Installation\Domain\Model\SetupClaim;
use Kcms\Features\Installation\Domain\Model\SetupProgress;
use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;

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
        $this->store = new FileSetupRecordStore(new ConfigurationStore($config), $config);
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

        $this->store->exclusively(fn () => $this->store->write($record));

        self::assertEquals($record, $this->store->read());
        self::assertFileExists($this->directory->path.'/config/installation.php');
    }

    public function testTheLockIsReentrant(): void
    {
        $runs = 0;
        $this->store->exclusively(function () use (&$runs): void {
            $this->store->exclusively(static function () use (&$runs): void {
                ++$runs;
            });
        });

        self::assertSame(1, $runs);
    }

    public function testAnInvalidFileIsReported(): void
    {
        self::assertNull(new ConfigurationStore($this->directory->path.'/config')->write('installation', ['progress' => 'finished']));

        $this->expectException(\UnexpectedValueException::class);

        $this->store->read();
    }
}
