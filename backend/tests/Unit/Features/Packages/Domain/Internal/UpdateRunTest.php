<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Features\Packages\DataAccess\FilesystemPackageWorkspace;
use Kcms\Features\Packages\Domain\Internal\CheckUpdatesFailure;
use Kcms\Features\Packages\Domain\Internal\RunUpdatesFailure;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRecovery;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Kcms\Features\Packages\Domain\Internal\UpdateVerification;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\InstalledPackage;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\UpdateCandidate;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\MigrateCoreFailure;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\UnpauseFailure;
use Kcms\Features\Packages\Domain\PublicApi\UpdateRunJob;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeBackup;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeInstallation;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeMigrations;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeRepository;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeUpdateMode;
use Kcms\Tests\Unit\Features\Packages\Fakes\InMemoryUpdates;
use PHPUnit\Framework\Attributes\DataProvider;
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

    private FakeUpdateMode $mode;

    private FakeInstallation $installation;

    private FakeBackup $backup;

    private FakeMigrations $migrations;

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
        $this->mode = new FakeUpdateMode();
        $this->installation = new FakeInstallation($this->directory->path.'/kcms/releases/0.1.0');
        $this->backup = new FakeBackup();
        $this->migrations = new FakeMigrations();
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

        $update = $this->updates->get($update->id);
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
        self::assertSame(['take'], $this->backup->events);
        self::assertSame([$this->directory->path.'/kcms/releases/0.1.1'], $this->migrations->ran);
        self::assertFileExists($this->directory->path.'/kcms/releases/0.1.1/backend/src/Kernel.php');
    }

    public function testAPassedHealthCheckCompletesTheUpdateAndEndsThePause(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);

        self::assertTrue($this->verification()->settle($update->id, static fn (): ?string => null));

        self::assertSame(UpdateStatus::Completed, $this->updates->get($update->id)->status);
        self::assertFalse($this->installation->pause);
        self::assertSame('0.1.1', $this->installation->release);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAnUnrecordedCompletionKeepsThePreviousReleaseAndTheSnapshot(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);
        $this->updates->refusedStatus = UpdateStatus::Completed;

        self::assertTrue($this->verification()->settle($update->id, static fn (): ?string => null));

        self::assertNotSame(UpdateStatus::Completed, $this->updates->get($update->id)->status);
        self::assertDirectoryExists($this->directory->path.'/kcms/releases/0.1.0');
        self::assertDirectoryExists($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAFailedHealthCheckRestoresTheSnapshotAndThePreviousRelease(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);

        self::assertFalse($this->verification()->settle($update->id, static fn (): string => 'The API operation answered 500.'));

        $failed = $this->updates->get($update->id);
        self::assertSame(UpdateStatus::Pending, $failed->status);
        self::assertSame(1, $failed->attempts);
        self::assertSame('verify: The API operation answered 500.', $failed->lastError);
        self::assertEquals($this->clock->now()->modify('+3600 seconds'), $failed->retryAt);
        self::assertSame(['take', 'restore'], $this->backup->events);
        self::assertSame('0.1.0', $this->installation->release);
        self::assertSame($this->directory->path.'/kcms/releases/0.1.0', $this->installation->code);
        self::assertFalse($this->installation->pause);
    }

    public function testABugInTheHealthCheckRollsBackBeforeItUnwinds(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);

        try {
            $this->verification()->settle($update->id, static fn (): ?string => throw new \Error('Class "Kcms\Missing" not found'));
            self::fail('The bug did not unwind.');
        } catch (\Error $error) {
            self::assertSame('Class "Kcms\Missing" not found', $error->getMessage());
        }

        self::assertSame('verify: The health check broke off with an unexpected error.', $this->updates->get($update->id)->lastError);
        self::assertSame('0.1.0', $this->installation->release);
        self::assertFalse($this->installation->pause);
    }

    public function testOnlyOneRequestSettlesAnUpdate(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);
        (void) $this->updates->claim($update->id, UpdateStatus::Verifying, UpdateStatus::Settling, $this->clock->now());

        self::assertFalse($this->verification()->settle($update->id, static fn (): ?string => self::fail('A second request ran the smoke test.')));
        self::assertNotFalse($this->installation->pause);
    }

    public function testAPauseWithoutOpenUpdateEnds(): void
    {
        (void) $this->installation->pause('gone');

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
        self::assertSame(UpdateStep::Place, $this->updates->get($update->id)->step);
        self::assertSame([], $this->installation->events);

        (void) $this->runner()->run(static fn (): bool => true);
        self::assertSame(UpdateStatus::Verifying, $this->updates->get($update->id)->status);
    }

    public function testATamperedArchiveFailsBeforeThePauseWithoutTouchingTheSite(): void
    {
        $update = $this->coreUpdate(tamper: true);

        (void) $this->runner()->run(static fn (): bool => true);

        $failed = $this->updates->get($update->id);
        self::assertSame(UpdateStatus::Pending, $failed->status);
        self::assertSame(UpdateStep::Download, $failed->step);
        self::assertStringStartsWith('download: The archive does not match', (string) $failed->lastError);
        self::assertSame([], $this->installation->events);
        self::assertSame([], $this->backup->events);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAManifestThatDiffersFromTheIndexEntryIsRejected(): void
    {
        $update = $this->coreUpdate(manifestVersion: '0.1.2');

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('"version" does not match', (string) $this->updates->get($update->id)->lastError);
        self::assertSame([], $this->installation->events);
    }

    public function testAFileThatDoesNotCompileStopsTheUpdateInStaging(): void
    {
        $update = $this->coreUpdate(kernel: '<?php final class Kernel {');

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertStringStartsWith('check: PHP files do not compile', (string) $this->updates->get($update->id)->lastError);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/releases/0.1.1');
    }

    public function testAFailedMigrationRestoresTheSnapshotAndEndsThePause(): void
    {
        $update = $this->coreUpdate();
        $this->migrations->failure = MigrateCoreFailure::MigrationFailed;

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertSame('migrate: The core migrations failed: MigrationFailed.', $this->updates->get($update->id)->lastError);
        self::assertSame(['failedStep' => 'migrate', 'failedAt' => $this->clock->now()->format(\DateTimeInterface::ATOM)], $this->updates->get($update->id)->progress);
        self::assertSame(['take', 'restore'], $this->backup->events);
        self::assertSame(['pause', 'unpause'], $this->installation->events);
        self::assertSame('0.1.0', $this->installation->release);
    }

    public function testAFailedSwitchReactivatesThePreviousRelease(): void
    {
        $update = $this->coreUpdate();
        $this->installation->failSwitch = true;

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertSame('activate: Cannot replace /srv/www/index.php; the disk may be full.', $this->updates->get($update->id)->lastError);
        self::assertSame(['pause', 'switch:0.1.0', 'unpause'], $this->installation->events);
    }

    public function testABugInTheSwitchRollsBackBeforeItUnwinds(): void
    {
        $update = $this->coreUpdate();
        $this->installation->bugInSwitch = true;

        try {
            (void) $this->runner()->run(static fn (): bool => true);
            self::fail('The bug did not unwind.');
        } catch (Unrecoverable $bug) {
            self::assertSame('the web root files of a release are listed once', $bug->getMessage());
        }

        $failed = $this->updates->get($update->id);
        self::assertSame(UpdateStatus::Pending, $failed->status);
        self::assertSame(1, $failed->attempts);
        self::assertSame('activate: The step broke off with an unexpected error.', $failed->lastError);
        self::assertSame(['take', 'restore'], $this->backup->events);
        self::assertSame(['pause', 'switch:0.1.0', 'unpause'], $this->installation->events);
        self::assertSame($this->directory->path.'/kcms/releases/0.1.0', $this->installation->code);
        self::assertFalse($this->installation->pause);
        self::assertDirectoryDoesNotExist($this->directory->path.'/kcms/data/tmp/updates/'.$update->id);
    }

    public function testAPauseThatDoesNotEndIsRecordedWithTheFailure(): void
    {
        $update = $this->coreUpdate();
        $this->migrations->failure = MigrateCoreFailure::DatabaseFailed;
        $this->installation->unpauseFailure = UnpauseFailure::FileNotDeleted;

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertSame(
            'migrate: The core migrations failed: DatabaseFailed.; ending the pause failed: Cannot delete the update pause file.',
            $this->updates->get($update->id)->lastError,
        );
        self::assertSame(['take', 'restore'], $this->backup->events);
    }

    public function testAnUnreachableArchiveFailsTheDownload(): void
    {
        $update = $this->coreUpdate();
        $this->repository->files = [];

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertSame('download: Request failed: https://packages.example answered with status 404.', $this->updates->get($update->id)->lastError);
        self::assertSame([], $this->installation->events);
    }

    public function testAnUnavailableUpdateStoreFailsTheRun(): void
    {
        $this->coreUpdate();
        $this->updates->unavailable = true;

        self::assertSame(RunUpdatesFailure::UpdatesUnavailable, $this->runner()->run(static fn (): bool => true));
    }

    public function testAnUnavailableUpdateStoreFailsTheCheck(): void
    {
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 1);
        $this->updates->unavailable = true;

        self::assertSame(CheckUpdatesFailure::UpdatesUnavailable, $this->check()->run());
    }

    public function testAnUnavailableUpdateStoreKeepsThePause(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);
        $this->updates->unavailable = true;

        self::assertFalse($this->verification()->settle($update->id, static fn (): ?string => self::fail('The smoke test ran.')));
        self::assertNotFalse($this->installation->pause);
    }

    public function testAnInterruptedStepFailsTheUpdateInsteadOfRepeatingIt(): void
    {
        $update = $this->coreUpdate();
        (void) $this->updates->save($update->withStatus(UpdateStatus::Running)->startingStep($this->clock->now()), $this->clock->now());

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertSame('download: The step was interrupted.', $this->updates->get($update->id)->lastError);
    }

    public function testAnUpdateThatIsNeverVerifiedIsRolledBackAfterTheTimeout(): void
    {
        $update = $this->coreUpdate();
        (void) $this->runner()->run(static fn (): bool => true);

        $this->clock->advance(UpdateRunner::VERIFY_TIMEOUT_SECONDS - 1);
        (void) $this->runner()->run(static fn (): bool => true);
        self::assertSame(UpdateStatus::Verifying, $this->updates->get($update->id)->status);

        $this->clock->advance(1);
        (void) $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('in time', (string) $this->updates->get($update->id)->lastError);
        self::assertSame('0.1.0', $this->installation->release);
        self::assertFalse($this->installation->pause);
    }

    public function testAFailedUpdateIsRetriedAfterTheDelayAndAbandonedAfterTheThirdAttempt(): void
    {
        $update = $this->coreUpdate(tamper: true);

        for ($attempt = 1; $attempt <= PackageUpdate::MAX_ATTEMPTS; ++$attempt) {
            (void) $this->runner()->run(static fn (): bool => true);
            self::assertSame($attempt, $this->updates->get($update->id)->attempts);
            self::assertFalse($this->runner()->run(static fn (): bool => true), 'The retry waits for its time.');
            $this->clock->advance(UpdateRecovery::RETRY_DELAY_SECONDS);
        }

        self::assertSame(UpdateStatus::Abandoned, $this->updates->get($update->id)->status);
        self::assertFalse($this->runner()->run(static fn (): bool => true));
    }

    public function testInManualModeAFoundUpdateWaits(): void
    {
        $this->mode->mode = UpdateMode::Manual;
        $update = $this->coreUpdate();

        self::assertFalse($this->runner()->run(static fn (): bool => true));

        self::assertEquals($update, $this->updates->get($update->id));
    }

    #[DataProvider('modes')]
    public function testARequestedUpdateStartsInEitherMode(ReadUpdateModeFailure|UpdateMode $mode): void
    {
        $this->mode->mode = $mode;
        $update = $this->coreUpdate();
        self::assertTrue($this->updates->request($update->id, $this->clock->now()));

        self::assertTrue($this->runner()->run(static fn (): bool => true));

        self::assertSame(UpdateStatus::Verifying, $this->updates->get($update->id)->status);
    }

    /**
     * @return iterable<string, array{ReadUpdateModeFailure|UpdateMode}>
     */
    public static function modes(): iterable
    {
        yield 'automatic' => [UpdateMode::Automatic];

        yield 'manual' => [UpdateMode::Manual];

        yield 'unreadable' => [ReadUpdateModeFailure::FileInvalid];
    }

    public function testARequestedUpdateWithoutTimeForAStepAsksToRunAgain(): void
    {
        $update = $this->coreUpdate();
        self::assertTrue($this->updates->request($update->id, $this->clock->now()));

        $job = new UpdateRunJob(fn (): UpdateRunner => $this->runner(), new NullLogger());
        self::assertSame(JobResult::MoreWork, $job->run(TimeBudget::of($this->clock, UpdateRunJob::MIN_STEP_SECONDS - 0.5)));
        self::assertSame(UpdateStep::Download, $this->updates->get($update->id)->step);

        self::assertSame(JobResult::MoreWork, $job->run(TimeBudget::of($this->clock, UpdateRunJob::MIN_STEP_SECONDS)));
        self::assertSame(UpdateStatus::Verifying, $this->updates->get($update->id)->status);
    }

    public function testAnUnreadableModeStartsNoUpdateAndFailsTheRun(): void
    {
        $this->mode->mode = ReadUpdateModeFailure::FileUnreadable;
        $update = $this->coreUpdate();

        self::assertSame(RunUpdatesFailure::ModeUnreadable, $this->runner()->run(static fn (): bool => true));

        self::assertEquals($update, $this->updates->get($update->id));
    }

    public function testInManualModeARunningUpdateGoesOn(): void
    {
        $update = $this->coreUpdate();
        $steps = 0;
        (void) $this->runner()->run(static function () use (&$steps): bool {
            return ++$steps <= 1;
        });
        $this->mode->mode = UpdateMode::Manual;

        self::assertTrue($this->runner()->run(static fn (): bool => true));

        self::assertSame(UpdateStatus::Verifying, $this->updates->get($update->id)->status);
    }

    public function testARequestIgnoresTheRetryTimeAndGivesOneAttempt(): void
    {
        $this->mode->mode = UpdateMode::Manual;
        $update = $this->coreUpdate(tamper: true);

        foreach ([UpdateStatus::Pending, UpdateStatus::Pending, UpdateStatus::Abandoned, UpdateStatus::Abandoned] as $attempt => $status) {
            self::assertTrue($this->updates->request($update->id, $this->clock->now()));
            (void) $this->runner()->run(static fn (): bool => true);
            $failed = $this->updates->get($update->id);
            self::assertSame([$status, $attempt + 1], [$failed->status, $failed->attempts]);

            self::assertFalse($this->runner()->run(static fn (): bool => true), 'It waits for the next request.');
            $this->clock->advance(UpdateRecovery::RETRY_DELAY_SECONDS);
            self::assertFalse($this->runner()->run(static fn (): bool => true), 'Also after the retry time.');
        }
    }

    public function testARequestDuringTheCheckWinsAgainstANewerVersion(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 1);
        [$requested] = self::found($check);
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.2')], 2);
        $this->updates->meanwhile = fn (): mixed => $this->updates->request($requested->id, $this->clock->now());

        self::assertSame([], self::found($check));
        self::assertSame(UpdateStatus::Requested, $this->updates->get($requested->id)->status);
        self::assertSame([], self::found($check), 'Later checks leave the requested update alone as well.');
        self::assertSame([$requested->id], array_keys($this->updates->updates));
    }

    public function testTheDevelopmentReleaseIsNeverReplaced(): void
    {
        $this->installation->development = true;
        $update = $this->coreUpdate();

        (void) $this->runner()->run(static fn (): bool => true);

        self::assertStringContainsString('development release', (string) $this->updates->get($update->id)->lastError);
        self::assertSame([], $this->installation->events);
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

        $found = self::found($check);

        self::assertSame(['0.1.2'], array_map(static fn (PackageUpdate $update): string => $update->toVersion(), $found));
        self::assertSame(1, $this->repository->source->trust->highestSequence);
        self::assertSame([], self::found($check), 'A known version is not recorded twice.');
    }

    public function testThePendingUpdateGivesWayToANewerVersion(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 1);
        [$older] = self::found($check);
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1'), self::entry(PackageType::Core, 'kcms-core', '0.1.2')], 2);

        self::found($check);

        self::assertSame(UpdateStatus::Superseded, $this->updates->get($older->id)->status);
        $open = $this->updates->open();
        self::assertIsArray($open);
        self::assertCount(1, $open);
    }

    public function testAnUpdateForANewerPhpVersionIsNotStarted(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1', '>=99')], 1);
        [$update] = self::found($check);

        self::assertFalse($this->runner()->run(static fn (): bool => true));

        self::assertEquals($update, $this->updates->get($update->id));
    }

    public function testASupersededVersionThatIsSelectedAgainIsReopened(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 1);
        [$first] = self::found($check);
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1'), self::entry(PackageType::Core, 'kcms-core', '0.1.2')], 2);
        [$second] = self::found($check);
        // Version 0.1.2 is withdrawn, and 0.1.1 was packed again.
        $this->signIndex([[...self::entry(PackageType::Core, 'kcms-core', '0.1.1'), 'size' => 2]], 3);

        [$reopened] = self::found($check);

        self::assertSame($first->id, $reopened->id);
        self::assertSame([UpdateStatus::Pending, 0, 2], [$reopened->status, $reopened->attempts, $reopened->entry->size]);
        self::assertSame(UpdateStatus::Superseded, $this->updates->get($second->id)->status);
        self::assertSame([], self::found($check), 'The reopened update is known.');
    }

    public function testARejectedIndexIsRecordedWithoutUpdates(): void
    {
        $check = $this->check();
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.1')], 2);
        self::found($check);
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '0.1.5')], 1);

        self::assertSame([], self::found($check));
        $checks = $this->repository->checks;
        self::assertStringContainsString('Sequence 1 is lower', (string) (array_pop($checks)[1] ?? ''));
    }

    public function testAnUnreachableIndexIsRecordedWithoutUpdates(): void
    {
        self::assertSame([], self::found($this->check()));

        self::assertEquals([[new SourceTrust(''), 'Request failed: https://packages.example answered with status 404.']], $this->repository->checks);
    }

    public function testTheCheckOffersNoCoreUpdateToTheDevelopmentRelease(): void
    {
        $this->installation->development = true;
        $this->signIndex([self::entry(PackageType::Core, 'kcms-core', '9.0.0')], 1);

        self::assertSame([], self::found($this->check()));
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
        (void) $this->updates->save($update, $this->clock->now());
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
    private static function entry(PackageType $type, string $id, string $version, string $php = '>=8.5'): array
    {
        return ['id' => $id, 'type' => $type->value, 'version' => $version, 'requires' => ['php' => $php], 'location' => "packages/{$id}/{$id}-{$version}.zip", 'size' => 1, 'sha256' => str_repeat('a', 64)];
    }

    /**
     * @return list<PackageUpdate>
     */
    private static function found(UpdateCheck $check): array
    {
        $found = $check->run();
        self::assertIsArray($found);

        return $found;
    }

    private function check(): UpdateCheck
    {
        return new UpdateCheck($this->repository, $this->updates, $this->repository, $this->installation, $this->clock, new NullLogger());
    }

    private function recovery(): UpdateRecovery
    {
        return new UpdateRecovery($this->updates, $this->workspace(), $this->installation, $this->backup, $this->clock, new NullLogger());
    }

    private function runner(): UpdateRunner
    {
        return new UpdateRunner(
            $this->updates,
            $this->repository,
            $this->mode,
            $this->repository,
            $this->workspace(),
            $this->installation,
            $this->backup,
            $this->migrations,
            $this->recovery(),
            $this->clock,
            new NullLogger(),
        );
    }

    private function verification(): UpdateVerification
    {
        return new UpdateVerification($this->updates, $this->installation, $this->recovery(), $this->clock, new NullLogger());
    }

    private function workspace(): FilesystemPackageWorkspace
    {
        return new FilesystemPackageWorkspace(ConfigurationFixtures::paths($this->installation->code, $this->directory->path.'/kcms/data', $this->installation->release));
    }
}
