<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\DatabaseSnapshot;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Network\PublicApi\HttpClient;
use Kcms\Features\Packages\DataAccess\DatabaseCoreMigrations;
use Kcms\Features\Packages\DataAccess\FilesystemPackageWorkspace;
use Kcms\Features\Packages\DataAccess\FileUpdateModeStore;
use Kcms\Features\Packages\DataAccess\NetworkRepositoryClient;
use Kcms\Features\Packages\DataAccess\PathsFileInstallation;
use Kcms\Features\Packages\DataAccess\SnapshotDatabaseBackup;
use Kcms\Features\Packages\DataAccess\SqlSourceStore;
use Kcms\Features\Packages\DataAccess\SqlUpdateStore;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRecovery;
use Kcms\Features\Packages\Domain\Internal\UpdateRequests;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Kcms\Features\Packages\Domain\Internal\UpdateVerification;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Packages feature (ADR 026).
 */
final class PackagesAssembly
{
    private ?SqlUpdateStore $updates = null;

    private ?SqlSourceStore $sources = null;

    private ?UpdateRecovery $recovery = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly HttpClient $http,
    ) {}

    public function updateCheck(): UpdateCheck
    {
        return new UpdateCheck(
            $this->sources(),
            $this->updates(),
            new NetworkRepositoryClient($this->http),
            $this->installation(),
            $this->clock,
            $this->logger,
        );
    }

    public function updateRequests(): UpdateRequests
    {
        return new UpdateRequests(
            $this->updates(),
            $this->sources(),
            $this->mode(),
            $this->installation(),
            $this->clock,
            $this->logger,
        );
    }

    public function updateRunner(): UpdateRunner
    {
        return new UpdateRunner(
            $this->updates(),
            $this->sources(),
            $this->mode(),
            new NetworkRepositoryClient($this->http),
            $this->workspace(),
            $this->installation(),
            new SnapshotDatabaseBackup(new DatabaseSnapshot($this->persistence, $this->logger)),
            new DatabaseCoreMigrations($this->migrationRunner()),
            $this->recovery(),
            $this->clock,
            $this->logger,
        );
    }

    public function updateVerification(): UpdateVerification
    {
        return new UpdateVerification($this->updates(), $this->installation(), $this->recovery(), $this->clock, $this->logger);
    }

    private function recovery(): UpdateRecovery
    {
        return $this->recovery ??= new UpdateRecovery(
            $this->updates(),
            $this->workspace(),
            $this->installation(),
            new SnapshotDatabaseBackup(new DatabaseSnapshot($this->persistence, $this->logger)),
            $this->clock,
            $this->logger,
        );
    }

    private function updates(): SqlUpdateStore
    {
        return $this->updates ??= new SqlUpdateStore($this->persistence, $this->logger);
    }

    private function sources(): SqlSourceStore
    {
        return $this->sources ??= new SqlSourceStore($this->persistence, $this->configurationStore(), $this->logger);
    }

    private function mode(): FileUpdateModeStore
    {
        return new FileUpdateModeStore($this->configurationStore(), $this->logger);
    }

    private function configurationStore(): ConfigurationStore
    {
        return new ConfigurationStore($this->configuration->paths->configDirectory());
    }

    private function workspace(): FilesystemPackageWorkspace
    {
        return new FilesystemPackageWorkspace($this->configuration->paths);
    }

    private function installation(): PathsFileInstallation
    {
        return new PathsFileInstallation($this->configuration, $this->documentRoot);
    }

    private function migrationRunner(): MigrationRunner
    {
        return new MigrationRunner($this->persistence, $this->logger);
    }
}
