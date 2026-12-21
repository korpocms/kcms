<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Features\Packages\DataAccess\FilesystemPackageWorkspace;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRecovery;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Kcms\Features\Packages\Domain\Internal\UpdateVerification;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Model\PluginState;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeBackup;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeInstallation;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeMigrations;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeRepository;
use Kcms\Tests\Unit\Features\Packages\Fakes\InMemoryPluginRegistry;
use Kcms\Tests\Unit\Features\Packages\Fakes\InMemoryUpdates;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The state machine of an update run (ADR 017, ADR 018) with the real
 * package workspace in a temporary directory and fakes for everything
 * else.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpdateRunTest extends TestCase
{
    private TemporaryDirectory $directory;

    private FrozenClock $clock;

    private InMemoryUpdates $updates;

    private FakeRepository $repository;

    private FakeInstallation $installation;

    private FakeBackup $backup;

    private FakeMigrations $migrations;

    private InMemoryPluginRegistry $registry;

    /** @var non-empty-string */
    private string $rootKeys;

    /** @var non-empty-string */
    private string $signingKeys;

    protected function setUp(): void
    {
        $this->directory = new TemporaryDirectory();
        mkdir($this->directory->path.'/kcms/data', 0o777, true);
        mkdir($this->directory->path.'/kcms/releases/0.1.0/backend', 0o777, true);
        $this->clock = new FrozenClock();
        $this->updates = new InMemoryUpdates();
        $this->repository = new FakeRepository();
        $this->installation = new FakeInstallation($this->directory->path.'/kcms/releases/0.1.0');
        $this->backup = new FakeBackup();
        $this->migrations = new FakeMigrations();
        $this->registry = new InMemoryPluginRegistry();
        $this->rootKeys = sodium_crypto_sign_keypair();
        $this->signingKeys = sodium_crypto_sign_keypair();
    }

    protected function tearDown(): void
    {
        $this->directory->remove();
    }

    public function testACoreUpdateRunsEveryStepUntilItWaitsForTheHealthCheck(): void
    {
        $update = $this->coreUpdate();

        self::assertTrue($this->runner()->run(static fn (): bool => true));

        $update = $this->updates->find($update->id);
        self::assertNotNull($update);
        self::assertSame(UpdateStatus::Verifying, $update->status);
        self::assertSame(UpdateStep::Verify, $update->step);
        self::assertSame([
            'running/download', 'running/download', 'running/extract', 'running/extract', 'running/check', 'running/check',
            'running/place', 'running/place', 'running/pause', 'running/pause', 'running/snapshot', 'running/snapshot',
            'running/migrate', 'running/migrate', 'running/activate', 'running/activate',
            // The switch saves the previous release before it switches.
            'running/activate', 'verifying/verify', 'verifying/verify',
        ], $this->updates->history);
        self::assertSame(['pause', 'switch:0.1.1', 'pause:verifying'], $this->installation->events);
        self::assertSame(['take:all'], $this->backup->events);
        self::assertSame([$this->directory->path.'/kcms/releases/0.1.1'], $this->migrations->ran);
        self::assertFileExists($this->directory->path.'/kcms/releases/0.1.1/backend/src/Kernel.php');
    }

    public function testAPassedHealthCheckCompletesTheUpdateAndEndsThePause(): void
    {
        $update = $this->coreUpdate();
        $this->runner()->run(static fn (): bool => true);

        self::assertTrue($this->verification()->settle($update->id, static fn (): ?string => null));

        self::assertSame(UpdateStatus::Completed, $this->updates->find($update->id)?->status);
        self::assertFalse($this->installation->pause);
        self::assertSame('0.1.1', $this->installation->release);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAFailedHealthCheckRestoresTheSnapshotAndThePreviousRelease(): void
    {
        $update = $this->coreUpdate();
        $this->runner()->run(static fn (): bool => true);

        self::assertFalse($this->verification()->settle($update->id, static fn (): string => 'The API operation answered 500.'));

        $failed = $this->updates->find($update->id);
        self::assertSame(UpdateStatus::Pending, $failed?->status);
        self::assertSame(1, $failed->attempts);
        self::assertSame('verify: The API operation answered 500.', $failed->lastError);
        self::assertEquals($this->clock->now()->modify('+3600 seconds'), $failed->retryAt);
        self::assertSame(['take:all', 'restore:all'], $this->backup->events);
        self::assertSame('0.1.0', $this->installation->release);
        self::assertSame($this->directory->path.'/kcms/releases/0.1.0', $this->installation->code);
        self::assertFalse($this->installation->pause);
    }

    public function testAnExceptionInTheHealthCheckRollsBack(): void
    {
        $update = $this->coreUpdate();
        $this->runner()->run(static fn (): bool => true);

        self::assertFalse($this->verification()->settle($update->id, static fn (): ?string => throw new \Error('Class "Kcms\Missing" not found')));

        self::assertStringContainsString('Class "Kcms\Missing" not found', (string) $this->updates->find($update->id)?->lastError);
        self::assertSame('0.1.0', $this->installation->release);
    }

    public function testOnlyOneRequestSettlesAnUpdate(): void
    {
        $update = $this->coreUpdate();
        $this->runner()->run(static fn (): bool => true);
        $this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $this->clock->now());

        self::assertFalse($this->verification()->settle($update->id, static fn (): ?string => self::fail('A second request ran the smoke test.')));
        self::assertNotFalse($this->installation->pause);
    }

    public function testAPauseWithoutOpenUpdateEnds(): void
    {
        $this->installation->pause('gone');

        self::assertTrue($this->verification()->settle('gone', static fn (): ?string => null));
        self::assertFalse($this->installation->pause);
    }

    public function testTheBudgetStopsTheRunBetweenStepsAndTheNextRunContinues(): void
    {
        $update = $this->coreUpdate();
        $steps = 0;
        $budget = static function () use (&$steps): bool {
            return ++$steps <= 3;
        };

        self::assertTrue($this->runner()->run($budget));
        self::assertSame(UpdateStep::Place, $this->updates->find($update->id)?->step);
        self::assertSame([], $this->installation->events);

        $this->runner()->run(static fn (): bool => true);
        self::assertSame(UpdateStatus::Verifying, $this->updates->find($update->id)?->status);
    }

    public function testATamperedArchiveFailsBeforeThePauseWithoutTouchingTheSite(): void
    {
        $update = $this->coreUpdate(tamper: true);

        $this->runner()->run(static fn (): bool => true);

        $failed = $this->updates->find($update->id);
        self::assertSame(UpdateStatus::Pending, $failed?->status);
        self::assertSame(UpdateStep::Download, $failed->step);
        self::assertStringStartsWith('download: The archive does not match', (string) $failed->lastError);
        self::assertSame([], $this->installation->events);
        self::assertSame([], $this->backup->events);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAManifestThatDiffersFromTheIndexEntryIsRejected(): void
    {
        $update = $this->coreUpdate(manifestVersion: '0.1.2');

        $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('"version" does not match', (string) $this->updates->find($update->id)?->lastError);
        self::assertSame([], $this->installation->events);
    }

    public function testAFileThatDoesNotCompileStopsTheUpdateInStaging(): void
    {
        $update = $this->coreUpdate(kernel: '<?php final class Kernel {');

        $this->runner()->run(static fn (): bool => true);

        self::assertStringStartsWith('check: PHP files do not compile', (string) $this->updates->find($update->id)?->lastError);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/releases/0.1.1');
    }

    public function testAFailedMigrationRestoresTheSnapshotAndEndsThePause(): void
    {
        $update = $this->coreUpdate();
        $this->migrations->failure = new \RuntimeException('Table exists');

        $this->runner()->run(static fn (): bool => true);

        self::assertSame('migrate: Table exists', $this->updates->find($update->id)?->lastError);
        self::assertSame(['take:all', 'restore:all'], $this->backup->events);
        self::assertSame(['pause', 'unpause'], $this->installation->events);
        self::assertSame('0.1.0', $this->installation->release);
    }

    public function testAFailedSwitchReactivatesThePreviousRelease(): void
    {
        $update = $this->coreUpdate();
        $this->installation->failSwitch = true;

        $this->runner()->run(static fn (): bool => true);

        self::assertSame('activate: The disk is full.', $this->updates->find($update->id)?->lastError);
        self::assertSame(['pause', 'switch:0.1.0', 'unpause'], $this->installation->events);
    }

    public function testAnInterruptedStepFailsTheUpdateInsteadOfRepeatingIt(): void
    {
        $update = $this->coreUpdate();
        $this->updates->save($update->withStatus(UpdateStatus::Running)->startingStep($this->clock->now()), $this->clock->now());

        $this->runner()->run(static fn (): bool => true);

        self::assertSame('download: The step was interrupted.', $this->updates->find($update->id)?->lastError);
    }

    public function testAnUpdateThatIsNeverVerifiedIsRolledBackAfterTheTimeout(): void
    {
        $update = $this->coreUpdate();
        $this->runner()->run(static fn (): bool => true);

        $this->clock->advance(UpdateRunner::VERIFY_TIMEOUT_SECONDS - 1);
        $this->runner()->run(static fn (): bool => true);
        self::assertSame(UpdateStatus::Verifying, $this->updates->find($update->id)?->status);

        $this->clock->advance(1);
        $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('in time', (string) $this->updates->find($update->id)->lastError);
        self::assertSame('0.1.0', $this->installation->release);
        self::assertFalse($this->installation->pause);
    }

    public function testAFailedUpdateIsRetriedAfterTheDelayAndAbandonedAfterTheThirdAttempt(): void
    {
        $update = $this->coreUpdate(tamper: true);

        for ($attempt = 1; $attempt <= PackageUpdate::MAX_ATTEMPTS; ++$attempt) {
            $this->runner()->run(static fn (): bool => true);
            self::assertSame($attempt, $this->updates->find($update->id)?->attempts);
            self::assertFalse($this->runner()->run(static fn (): bool => true), 'The retry waits for its time.');
            $this->clock->advance(UpdateRecovery::RETRY_DELAY_SECONDS);
        }

        self::assertSame(UpdateStatus::Abandoned, $this->updates->find($update->id)?->status);
        self::assertFalse($this->runner()->run(static fn (): bool => true));
    }

    public function testTheDevelopmentReleaseIsNeverReplaced(): void
    {
        $this->installation->development = true;
        $update = $this->coreUpdate();

        $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('development release', (string) $this->updates->find($update->id)?->lastError);
        self::assertSame([], $this->installation->events);
    }

    public function testAPluginUpdateSwitchesTheRegistryAndRollsItBack(): void
    {
        $previous = $this->directory->path.'/kcms/plugins/example/0.1.0';
        mkdir($previous, 0o777, true);
        $this->registry->save(new PluginRecord('example', '0.1.0', 'source-1', PluginState::Enabled, $previous, $this->clock->now()));
        $update = $this->update(PackageType::Plugin, 'example', '0.1.1', [
            'kcms-package.json' => json_encode(['format' => 1, 'id' => 'example', 'type' => 'plugin', 'version' => '0.1.1', 'requires' => ['php' => '>=8.5', 'contract' => '^0.1'], 'name' => 'Example'], JSON_THROW_ON_ERROR),
            'backend/src/ExamplePlugin.php' => '<?php',
            'frontend/index.js' => 'export {}',
        ], ['php' => '>=8.5', 'contract' => '^0.1']);

        $this->runner()->run(static fn (): bool => true);

        $placed = $this->directory->path.'/kcms/plugins/example/0.1.1';
        self::assertSame('0.1.1', $this->registry->find('example')?->version);
        self::assertSame($placed, $this->registry->find('example')->path);
        self::assertSame(['pause', 'publish:example@0.1.1', 'pause:verifying'], $this->installation->events);
        self::assertSame(['take:example'], $this->backup->events);
        self::assertSame(['example'], $this->migrations->ran);

        $this->verification()->settle($update->id, static fn (): string => 'The plugin example failed to register.');

        self::assertSame('0.1.0', $this->registry->find('example')?->version);
        self::assertSame($previous, $this->registry->find('example')->path);
        self::assertSame(PluginState::Enabled, $this->registry->find('example')?->state);
        self::assertSame(['take:example', 'restore:example'], $this->backup->events);
        self::assertContains('unpublish:example@0.1.1', $this->installation->events);
    }

    public function testTheCheckRecordsOnlyTheNewestVersionAndNoDowngrade(): void
    {
        $check = $this->check();
        $index = [
            self::entry(PackageType::Core, 'kcms-core', '0.0.9'),
            self::entry(PackageType::Core, 'kcms-core', '0.1.0'),
            self::entry(PackageType::Core, 'kcms-core', '0.1.1'),
            self::entry(PackageType::Core, 'kcms-core', '0.1.2'),
        ];
        $this->signIndex($index, 1);

        $found = $check->run();

        self::assertSame(['0.1.2'], array_map(static fn (PackageUpdate $update): string => $update->toVersion(), $found));
        self::assertSame(1, $this->repository->source->trust->highestSequence);
        self::assertSame([], $check->run(), 'A known version is not recorded twice.');
    }

    public function testThePendingUpdateGivesWayToANewerVersion(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 1);
        [$older] = $check->run();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1'), self::entry(PackageType::Core, 'kcms-core', '0.1.2')], 2);

        $check->run();

        self::assertSame(UpdateStatus::Superseded, $this->updates->find($older->id)?->status);
        self::assertCount(1, $this->updates->open());
    }

    public function testARejectedIndexIsRecordedWithoutUpdates(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 2);
        $check->run();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.5')], 1);

        self::assertSame([], $check->run());
        $checks = $this->repository->checks;
        self::assertStringContainsString('Sequence 1 is lower', (string) (array_pop($checks)[1] ?? ''));
    }

    public function testTheCheckOffersNoCoreUpdateToTheDevelopmentRelease(): void
    {
        $this->installation->development = true;
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '9.0.0')], 1);

        self::assertSame([], $this->check()->run());
    }

    private function coreUpdate(bool $tamper = false, string $manifestVersion = '0.1.1', string $kernel = '<?php final class Kernel {}'): PackageUpdate
    {
        return $this->update(PackageType::Core, 'kcms-core', '0.1.1', [
            'kcms-package.json' => json_encode(['format' => 1, 'id' => 'kcms-core', 'type' => 'core', 'version' => $manifestVersion, 'requires' => ['php' => '>=8.5']], JSON_THROW_ON_ERROR),
            'backend/src/Kernel.php' => $kernel,
            'backend/migrations/Core/Version1.php' => '<?php',
            'public/index.php' => '<?php',
        ], ['php' => '>=8.5'], $tamper);
    }

    /**
     * @param array<string, string> $files
     * @param array<string, string> $requires
     */
    private function update(PackageType $type, string $id, string $version, array $files, array $requires, bool $tamper = false): PackageUpdate
    {
        $archive = $this->directory->path.'/'.$id.'-'.$version.'.zip';
        $zip = new \ZipArchive();
        $zip->open($archive, \ZipArchive::CREATE);
        foreach ($files as $name => $contents) {
            $zip->addFromString($name, $contents);
        }
        $zip->close();
        $bytes = (string) file_get_contents($archive);
        $location = 'packages/'.$id.'/'.basename($archive);
        $this->repository->files['https://packages.example/'.$location] = $tamper ? $bytes.'x' : $bytes;

        $entry = new IndexEntry($id, $type, $version, $requires, [], $location, strlen($bytes), hash('sha256', $bytes));
        $update = PackageUpdate::found('update-'.$id, new UpdateCandidate(new InstalledPackage($id, $type, '0.1.0', 'source-1'), $entry), $this->clock->now());
        $this->updates->save($update, $this->clock->now());
        $this->updates->history = [];

        return $update;
    }

    /**
     * @param list<array<string, mixed>> $packages
     */
    private function signIndex(array $packages, int $sequence): void
    {
        $root = $this->rootKeys;
        $signing = $this->signingKeys;
        $this->repository->source = new RepositorySource(
            'source-1',
            'https://packages.example/',
            'kcms-test',
            true,
            new SourceTrust(base64_encode(sodium_crypto_sign_publickey($root)), $this->repository->source->trust->highestSequence, $this->repository->source->trust->highestKeyVersion),
        );
        $index = json_encode(['format' => 1, 'repository' => 'kcms-test', 'sequence' => $sequence, 'packages' => $packages], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        $publicKey = base64_encode(sodium_crypto_sign_publickey($signing));
        $this->repository->files['https://packages.example/index.json'] = $index;
        $this->repository->files['https://packages.example/index.json.sig'] = json_encode([
            'format' => 1,
            'certificate' => [
                'keyVersion' => 1,
                'publicKey' => $publicKey,
                'signature' => base64_encode(sodium_crypto_sign_detached("kcms-signing-key\n1\n{$publicKey}", sodium_crypto_sign_secretkey($root))),
            ],
            'signature' => base64_encode(sodium_crypto_sign_detached($index, sodium_crypto_sign_secretkey($signing))),
        ], JSON_THROW_ON_ERROR);
    }

    /**
     * @return array<string, mixed>
     */
    private static function entry(PackageType $type, string $id, string $version): array
    {
        return ['id' => $id, 'type' => $type->value, 'version' => $version, 'requires' => ['php' => '>=8.5'], 'location' => "packages/{$id}/{$id}-{$version}.zip", 'size' => 1, 'sha256' => str_repeat('a', 64)];
    }

    private function check(): UpdateCheck
    {
        return new UpdateCheck($this->repository, $this->updates, $this->repository, $this->registry, $this->installation, $this->clock, new NullLogger());
    }

    private function recovery(): UpdateRecovery
    {
        return new UpdateRecovery($this->updates, $this->workspace(), $this->installation, $this->backup, $this->registry, $this->clock, new NullLogger());
    }

    private function runner(): UpdateRunner
    {
        return new UpdateRunner(
            $this->updates,
            $this->repository,
            $this->repository,
            $this->workspace(),
            $this->installation,
            $this->backup,
            $this->migrations,
            $this->migrations,
            $this->registry,
            $this->registry,
            $this->recovery(),
            $this->clock,
            new NullLogger(),
        );
    }

    private function verification(): UpdateVerification
    {
        return new UpdateVerification($this->updates, $this->installation, $this->recovery(), $this->clock);
    }

    private function workspace(): FilesystemPackageWorkspace
    {
        return new FilesystemPackageWorkspace(new InstallationPaths($this->installation->code, $this->directory->path.'/kcms/data', $this->installation->release));
    }
}
