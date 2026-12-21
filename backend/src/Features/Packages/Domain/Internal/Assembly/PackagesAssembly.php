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
use Kcms\Features\Packages\DataAccess\DatabasePluginMigrations;
use Kcms\Features\Packages\DataAccess\FilesystemPackageWorkspace;
use Kcms\Features\Packages\DataAccess\NetworkRepositoryClient;
use Kcms\Features\Packages\DataAccess\PathsFileInstallation;
use Kcms\Features\Packages\DataAccess\SnapshotDatabaseBackup;
use Kcms\Features\Packages\DataAccess\SqlPluginRegistry;
use Kcms\Features\Packages\DataAccess\SqlSourceStore;
use Kcms\Features\Packages\DataAccess\SqlUpdateStore;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Internal\PluginLifecycle;
use Kcms\Features\Packages\Domain\Internal\UpdateCheck;
use Kcms\Features\Packages\Domain\Internal\UpdateRecovery;
use Kcms\Features\Packages\Domain\Internal\UpdateRunner;
use Kcms\Features\Packages\Domain\Internal\UpdateVerification;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Packages feature (ADR 026).
 */
final class PackagesAssembly
{
    private ?PluginLifecycle $plugins = null;

    private ?SqlUpdateStore $updates = null;

    private ?SqlSourceStore $sources = null;

    private ?UpdateRecovery $recovery = null;

    /**
     * @param list<string> $linkedDirectories
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly PluginInspector $inspector,
        private readonly array $linkedDirectories,
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly HttpClient $http,
    ) {}

    public function plugins(): PluginLifecycle
    {
        return $this->plugins ??= new PluginLifecycle(
            $this->registry(),
            $this->pluginMigrations(),
            $this->inspector,
            $this->clock,
            $this->logger,
            $this->linkedDirectories,
            $this->configuration->paths->isDevelopmentRelease(),
        );
    }

    public function updateCheck(): UpdateCheck
    {
        return new UpdateCheck(
            $this->sources(),
            $this->updates(),
            new NetworkRepositoryClient($this->http),
            $this->registry(),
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
            new NetworkRepositoryClient($this->http),
            $this->workspace(),
            $this->installation(),
            new SnapshotDatabaseBackup(new DatabaseSnapshot($this->persistence)),
            new DatabaseCoreMigrations($this->migrationRunner()),
            $this->pluginMigrations(),
            $this->registry(),
            $this->inspector,
            $this->recovery(),
            $this->clock,
            $this->logger,
        );
    }

    public function updateVerification(): UpdateVerification
    {
        return new UpdateVerification($this->updates(), $this->installation(), $this->recovery(), $this->clock);
    }

    private function recovery(): UpdateRecovery
    {
        return $this->recovery ??= new UpdateRecovery(
            $this->updates(),
            $this->workspace(),
            $this->installation(),
            new SnapshotDatabaseBackup(new DatabaseSnapshot($this->persistence)),
            $this->registry(),
            $this->clock,
            $this->logger,
        );
    }

    private function updates(): SqlUpdateStore
    {
        return $this->updates ??= new SqlUpdateStore($this->persistence);
    }

    private function sources(): SqlSourceStore
    {
        return $this->sources ??= new SqlSourceStore($this->persistence, new ConfigurationStore($this->configuration->paths->configDirectory()), $this->logger);
    }

    private function registry(): SqlPluginRegistry
    {
        return new SqlPluginRegistry($this->persistence);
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

    private function pluginMigrations(): DatabasePluginMigrations
    {
        return new DatabasePluginMigrations($this->migrationRunner());
    }
}
