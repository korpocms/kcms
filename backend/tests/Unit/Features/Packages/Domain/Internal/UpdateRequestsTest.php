<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Domain\Internal;

use Kcms\Features\Packages\Domain\Internal\InstallFailure;
use Kcms\Features\Packages\Domain\Internal\OverviewFailure;
use Kcms\Features\Packages\Domain\Internal\PhpRequirement;
use Kcms\Features\Packages\Domain\Internal\UpdateRecovery;
use Kcms\Features\Packages\Domain\Internal\UpdateRequests;
use Kcms\Features\Packages\Domain\Model\CoreUpdates;
use Kcms\Features\Packages\Domain\Model\CurrentUpdate;
use Kcms\Features\Packages\Domain\Model\CurrentUpdateState;
use Kcms\Features\Packages\Domain\Model\FailedAttempt;
use Kcms\Features\Packages\Domain\Model\IndexEntry;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\PackageUpdate;
use Kcms\Features\Packages\Domain\Model\RepositorySource;
use Kcms\Features\Packages\Domain\Model\SourceCheck;
use Kcms\Features\Packages\Domain\Model\SourceTrust;
use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Model\UpdateStatus;
use Kcms\Features\Packages\Domain\Model\UpdateStep;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeInstallation;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeRepository;
use Kcms\Tests\Unit\Features\Packages\Fakes\FakeUpdateMode;
use Kcms\Tests\Unit\Features\Packages\Fakes\InMemoryUpdates;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The state of the updates that administrators see (PRD 003), on an
 * installation of version 0.1.0 with PHP 8.5.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpdateRequestsTest extends TestCase
{
    private const string FOUND = '2026-12-30T10:00:00+00:00';

    private const string CHANGED = '2026-12-31T12:00:00+00:00';

    private const string RETRY = '2026-12-31T13:00:00+00:00';

    private InMemoryUpdates $updates;

    private FakeRepository $repository;

    private FakeUpdateMode $mode;

    private FakeInstallation $installation;

    protected function setUp(): void
    {
        $this->updates = new InMemoryUpdates();
        $this->repository = new FakeRepository();
        $this->mode = new FakeUpdateMode();
        $this->installation = new FakeInstallation();
    }

    public function testANewInstallationIsUpToDateAndNeverChecked(): void
    {
        self::assertEquals(new CoreUpdates('0.1.0', UpdateMode::Automatic, null, null, null), $this->overview());
    }

    public function testTheLastCheckIsThatOfTheOfficialSource(): void
    {
        $check = new SourceCheck(new \DateTimeImmutable(self::CHANGED), true);
        $this->repository->source = new RepositorySource('source-1', 'https://packages.example/', 'kcms-test', true, new SourceTrust(''), $check);

        self::assertSame($check, $this->overview()->lastCheck);
    }

    public function testTheLastCompletedUpdateIsTheOneCompletedLast(): void
    {
        $this->has('0.0.9', UpdateStatus::Completed, changed: '2026-12-01T00:00:00+00:00');
        $this->has('0.1.0', UpdateStatus::Completed);
        $this->has('0.0.8', UpdateStatus::Completed, changed: '2026-11-01T00:00:00+00:00');

        $overview = $this->overview();

        self::assertSame('0.1.0', $overview->lastCompleted?->toVersion());
        self::assertNull($overview->current);
    }

    #[DataProvider('statuses')]
    public function testAnUpdateUnderWayIsBeingPrepared(UpdateStatus $status): void
    {
        $this->has('0.1.1', $status);

        self::assertSame(CurrentUpdateState::Preparing, $this->current()->state);
    }

    /**
     * @return iterable<string, array{UpdateStatus}>
     */
    public static function statuses(): iterable
    {
        foreach ([UpdateStatus::Running, UpdateStatus::Verifying, UpdateStatus::Settling] as $status) {
            yield $status->value => [$status];
        }
    }

    public function testAPendingUpdateIsAvailable(): void
    {
        $this->has('0.1.1', UpdateStatus::Pending);

        self::assertEquals(new CurrentUpdate($this->updates->get('update-0.1.1'), CurrentUpdateState::Available), $this->current());
    }

    #[DataProvider('unsuitable')]
    public function testAnUpdateForAnotherPhpVersionIsUnsuitable(UpdateStatus $status, string $php): void
    {
        $this->has('0.1.1', $status, php: $php, lastError: UpdateStatus::Abandoned === $status ? 'check: The release requires PHP.' : null);

        $current = $this->current();

        self::assertSame([CurrentUpdateState::Unsuitable, $php, null], [$current->state, $current->requiredPhp, $current->failure]);
    }

    /**
     * @return iterable<string, array{UpdateStatus, string}>
     */
    public static function unsuitable(): iterable
    {
        yield 'pending' => [UpdateStatus::Pending, '>=8.6'];

        yield 'given up before unsuitable updates were left alone' => [UpdateStatus::Abandoned, '>=8.6'];

        yield 'invalid constraint' => [UpdateStatus::Pending, 'eight'];
    }

    public function testAFailedUpdateNamesItsStepTimeAndRetry(): void
    {
        $this->has('0.1.1', UpdateStatus::Pending, lastError: 'migrate: No.', progress: [UpdateRecovery::FAILED_STEP => 'migrate', UpdateRecovery::FAILED_AT => self::FOUND], retry: self::RETRY);

        $current = $this->current();

        self::assertSame(CurrentUpdateState::Failed, $current->state);
        self::assertEquals(new FailedAttempt(UpdateStep::Migrate, 'migrate: No.', new \DateTimeImmutable(self::FOUND), new \DateTimeImmutable(self::RETRY)), $current->failure);
    }

    public function testInManualModeAFailedUpdateIsNotRetried(): void
    {
        $this->mode->mode = UpdateMode::Manual;
        $this->has('0.1.1', UpdateStatus::Pending, lastError: 'migrate: No.', retry: self::RETRY);

        self::assertNull($this->current()->failure?->retryAt);
    }

    public function testAnAbandonedUpdateFromBeforeTheStepWasStoredReadsItFromTheLastError(): void
    {
        $this->has('0.1.1', UpdateStatus::Abandoned, lastError: 'verify: The API operation answered 500.', retry: self::RETRY);

        self::assertEquals(
            new FailedAttempt(UpdateStep::Verify, 'verify: The API operation answered 500.', new \DateTimeImmutable(self::CHANGED), null),
            $this->current()->failure,
        );
    }

    public function testAWaitingUpdateIsShownBeforeAnAbandonedOne(): void
    {
        $this->has('0.1.3', UpdateStatus::Abandoned, lastError: 'verify: No.');
        $this->has('0.1.2', UpdateStatus::Pending);

        self::assertSame('0.1.2', $this->current()->update->toVersion());
    }

    public function testOfTheAbandonedUpdatesTheNewestIsShown(): void
    {
        $this->has('0.1.10', UpdateStatus::Abandoned, lastError: 'verify: No.');
        $this->has('0.1.9', UpdateStatus::Abandoned, lastError: 'verify: No.');

        self::assertSame('0.1.10', $this->current()->update->toVersion());
    }

    public function testAnAbandonedOrSupersededUpdateOfThePastIsNotShown(): void
    {
        $this->has('0.0.9', UpdateStatus::Abandoned, lastError: 'verify: No.');
        $this->has('0.1.1', UpdateStatus::Superseded);

        self::assertNull($this->overview()->current);
    }

    public function testTheDevelopmentReleaseHasNoUpdate(): void
    {
        $this->installation->release = 'development';
        $this->installation->development = true;
        $this->has('0.1.1', UpdateStatus::Pending);

        $overview = $this->overview();

        self::assertSame(['development', null], [$overview->installedVersion, $overview->current]);
    }

    public function testAnUnreadableModeOrStoreIsAFailure(): void
    {
        $this->updates->unavailable = true;
        self::assertSame(OverviewFailure::UpdatesUnavailable, $this->requests()->overview());

        $this->mode->mode = ReadUpdateModeFailure::FileInvalid;
        self::assertSame(OverviewFailure::ModeUnreadable, $this->requests()->overview());
    }

    public function testARequestedUpdateIsWaiting(): void
    {
        $this->has('0.1.1', UpdateStatus::Requested, lastError: 'migrate: No.');

        self::assertEquals(new CurrentUpdate($this->updates->get('update-0.1.1'), CurrentUpdateState::Waiting), $this->current());
    }

    #[DataProvider('installable')]
    public function testInstallingRequestsTheUpdateAndKeepsWhyItFailed(UpdateStatus $status, ?string $lastError, UpdateMode $mode): void
    {
        $this->mode->mode = $mode;
        $this->has('0.1.1', $status, lastError: $lastError);

        self::assertNull($this->requests()->install('update-0.1.1'));

        $update = $this->updates->get('update-0.1.1');
        self::assertSame([UpdateStatus::Requested, $lastError, null], [$update->status, $update->lastError, $update->stepStartedAt]);
    }

    /**
     * @return iterable<string, array{UpdateStatus, ?string, UpdateMode}>
     */
    public static function installable(): iterable
    {
        yield 'found, manual' => [UpdateStatus::Pending, null, UpdateMode::Manual];

        yield 'found, automatic' => [UpdateStatus::Pending, null, UpdateMode::Automatic];

        yield 'failed' => [UpdateStatus::Pending, 'migrate: No.', UpdateMode::Automatic];

        yield 'given up' => [UpdateStatus::Abandoned, 'migrate: No.', UpdateMode::Automatic];
    }

    #[DataProvider('refused')]
    public function testAnUpdateThatCannotBeInstalledIsRefused(InstallFailure $expected, UpdateStatus $status, string $version = '0.1.1', string $php = '>=8.5'): void
    {
        $this->has($version, $status, php: $php);

        self::assertSame($expected, $this->requests()->install('update-'.$version));
        self::assertSame($status, $this->updates->get('update-'.$version)->status);
    }

    /**
     * @return iterable<string, array{0: InstallFailure, 1: UpdateStatus, 2?: string, 3?: string}>
     */
    public static function refused(): iterable
    {
        yield 'superseded' => [InstallFailure::Superseded, UpdateStatus::Superseded];

        yield 'installed' => [InstallFailure::Superseded, UpdateStatus::Completed, '0.1.0'];

        yield 'older than the installed version' => [InstallFailure::Superseded, UpdateStatus::Abandoned, '0.0.9'];

        yield 'requested' => [InstallFailure::AlreadyRunning, UpdateStatus::Requested];

        yield 'running' => [InstallFailure::AlreadyRunning, UpdateStatus::Running];

        yield 'verifying' => [InstallFailure::AlreadyRunning, UpdateStatus::Verifying];

        yield 'unsuitable' => [InstallFailure::Unsuitable, UpdateStatus::Pending, '0.1.1', '>=8.6'];
    }

    public function testOnlyTheUpdateThatIsShownIsInstalled(): void
    {
        $this->has('0.1.1', UpdateStatus::Abandoned, lastError: 'verify: No.');
        $this->has('0.1.2', UpdateStatus::Pending);

        self::assertSame(InstallFailure::Superseded, $this->requests()->install('update-0.1.1'));
        self::assertSame(InstallFailure::Superseded, $this->requests()->install('unknown'));

        $this->has('0.1.2', UpdateStatus::Running);
        self::assertSame(InstallFailure::AlreadyRunning, $this->requests()->install('update-0.1.1'));
    }

    #[DataProvider('changes')]
    public function testAChangeSinceTheUpdateWasReadIsNamed(InstallFailure $expected, UpdateStatus $meanwhile): void
    {
        $this->has('0.1.1', UpdateStatus::Pending);
        $this->updates->meanwhile = function () use ($meanwhile): void {
            $this->has('0.1.1', $meanwhile);
        };

        self::assertSame($expected, $this->requests()->install('update-0.1.1'));
        self::assertSame($meanwhile, $this->updates->get('update-0.1.1')->status);
    }

    /**
     * @return iterable<string, array{InstallFailure, UpdateStatus}>
     */
    public static function changes(): iterable
    {
        yield 'a run started it' => [InstallFailure::AlreadyRunning, UpdateStatus::Running];

        yield 'a check superseded it' => [InstallFailure::Superseded, UpdateStatus::Superseded];
    }

    public function testAnUnavailableStoreRefusesTheInstallation(): void
    {
        $this->updates->unavailable = true;

        self::assertSame(InstallFailure::UpdatesUnavailable, $this->requests()->install('update-0.1.1'));
    }

    /**
     * @param array<string, string> $progress
     */
    private function has(string $version, UpdateStatus $status, string $php = '>=8.5', ?string $lastError = null, array $progress = [], ?string $retry = null, string $changed = self::CHANGED): void
    {
        $this->updates->updates['update-'.$version] = new PackageUpdate(
            'update-'.$version,
            new IndexEntry('kcms-core', PackageType::Core, $version, ['php' => $php], [], 'packages/a.zip', 1, str_repeat('0', 64)),
            '0.1.0',
            'source-1',
            $status,
            UpdateStep::Download,
            null === $lastError ? 0 : 1,
            $lastError,
            $progress,
            null,
            null === $retry ? null : new \DateTimeImmutable($retry),
            new \DateTimeImmutable(self::FOUND),
            new \DateTimeImmutable($changed),
        );
    }

    private function requests(): UpdateRequests
    {
        return new UpdateRequests($this->updates, $this->repository, $this->mode, $this->installation, new FrozenClock(), new NullLogger(), new PhpRequirement('8.5.3'));
    }

    private function overview(): CoreUpdates
    {
        $overview = $this->requests()->overview();
        self::assertInstanceOf(CoreUpdates::class, $overview);

        return $overview;
    }

    private function current(): CurrentUpdate
    {
        $current = $this->overview()->current;
        self::assertNotNull($current);

        return $current;
    }
}
