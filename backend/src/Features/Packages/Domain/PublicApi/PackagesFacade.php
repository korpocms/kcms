<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Core\Scheduler\PublicApi\Job;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Packages\Domain\Internal\Assembly\PackagesAssembly;
use Kcms\Features\Packages\Domain\Internal\OverviewFailure;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Psr\Log\LoggerInterface;

/**
 * The updates of the core (ADR 017, ADR 018). Updates run as scheduled
 * work without a caller; administrators read their state (PRD 003).
 */
final class PackagesFacade
{
    private ?PackagesAssembly $assembly = null;

    /**
     * @param string $documentRoot the directory of the front controllers and the paths file, which updates switch
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly HttpClient $http,
    ) {}

    /**
     * The scheduled jobs of updates (ADR 018, ADR 033): the update check
     * every six hours and the update run, which continues open updates
     * step by step. Unprotected for the composition in app: scheduled work
     * runs without a caller.
     *
     * @return list<Job>
     */
    #[Unprotected]
    public function jobs(): array
    {
        return [
            new UpdateCheckJob(fn (): UpdateCheck => $this->assembly()->updateCheck(), $this->logger),
            new UpdateRunJob(fn (): UpdateRunner => $this->assembly()->updateRunner(), $this->logger),
        ];
    }

    /**
     * The installed version and the state of the updates.
     */
    #[\NoDiscard]
    public function updates(): UpdatesFailure|UpdatesOverview
    {
        $denied = $this->security->require(PackagesPermission::ManageUpdates);
        if (null !== $denied) {
            return new UpdatesDenied($denied->principalIsAnonymous);
        }
        $overview = $this->assembly()->updateRequests()->overview();
        if ($overview instanceof OverviewFailure) {
            return match ($overview) {
                OverviewFailure::ModeUnreadable => UpdatesUnreadable::ModeUnreadable,
                OverviewFailure::SourcesUnavailable => UpdatesUnreadable::SourcesUnreadable,
                OverviewFailure::UpdatesUnavailable => UpdatesUnreadable::UpdatesUnreadable,
            };
        }

        return UpdatesOverviewMapper::overview($overview);
    }

    /**
     * Settles the update whose new code is active (ADR 017): runs the smoke
     * test in this first request on the new code and completes the update,
     * or rolls it back. Unprotected for the kernel in app: the request that
     * settles is any request, also an anonymous one, and it never returns
     * data.
     *
     * @param string $updateId the update the pause names
     *
     * @return bool whether the pause ended with the new code active
     */
    #[Unprotected]
    public function settleUpdate(string $updateId, SmokeTest $smokeTest): bool
    {
        return $this->assembly()->updateVerification()->settle($updateId, static function () use ($smokeTest): ?string {
            $failure = $smokeTest->run();

            return null === $failure ? null : self::smokeTestText($failure);
        });
    }

    /**
     * The problem of the new code as the text the update records for the
     * administrators.
     */
    private static function smokeTestText(RunSmokeTestFailure $failure): string
    {
        return match (true) {
            $failure instanceof SmokeTestError => match ($failure) {
                SmokeTestError::Crashed => 'The health check failed with an unexpected error; see the log.',
                SmokeTestError::ConfigurationInvalid => 'The configuration of the installation is invalid; see the PHP error log.',
                SmokeTestError::RandomnessUnavailable => 'The system has no randomness.',
                SmokeTestError::DatabaseUnreachable => 'The database does not answer.',
                SmokeTestError::MigrationsDirectoryMissing => 'The state of the core migrations cannot be read: DirectoryMissing.',
                SmokeTestError::MigrationsInvalid => 'The state of the core migrations cannot be read: MigrationFailed.',
                SmokeTestError::MigrationsDatabaseFailed => 'The state of the core migrations cannot be read: DatabaseFailed.',
                SmokeTestError::OriginsFileUnreadable => 'The instance origins cannot be read: FileUnreadable.',
                SmokeTestError::OriginsFileMalformed => 'The instance origins cannot be read: FileMalformed.',
                SmokeTestError::OriginsEntryInvalid => 'The instance origins cannot be read: EntryInvalid.',
            },
            $failure instanceof SmokeTestMigrationsPending => 'Core migrations have not run: '.implode(', ', $failure->versions),
            $failure instanceof SmokeTestOperationFailed => sprintf('The API operation %s answered %d.', $failure->operation, $failure->status),
            $failure instanceof SmokeTestPageFailed => sprintf('The public page answered %d.', $failure->status),
        };
    }

    private function assembly(): PackagesAssembly
    {
        return $this->assembly ??= new PackagesAssembly(
            $this->persistence,
            $this->clock,
            $this->logger,
            $this->configuration,
            $this->documentRoot,
            $this->http,
        );
    }
}
