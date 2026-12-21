<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Features\Installation\DataAccess\ConfiguredInstallationDatabase;
use Kcms\Features\Installation\DataAccess\DocumentRootSetupCodeFile;
use Kcms\Features\Installation\DataAccess\FileSetupRecordStore;
use Kcms\Features\Installation\Domain\Extensions\FirstAdministratorCreator;
use Kcms\Features\Installation\Domain\Internal\SetupCodes;
use Kcms\Features\Installation\Domain\Internal\SetupCodeThrottle;
use Kcms\Features\Installation\Domain\Internal\SetupService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Installation feature (ADR 026).
 */
final class InstallationAssembly
{
    private ?SetupService $setup = null;

    public function __construct(
        private readonly InstallationConfiguration $configuration,
        private readonly string $documentRoot,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly FirstAdministratorCreator $administrators,
    ) {}

    public function setup(): SetupService
    {
        $paths = $this->configuration->paths;

        return $this->setup ??= new SetupService(
            new FileSetupRecordStore(new ConfigurationStore($paths->configDirectory()), $paths->configDirectory(), $this->logger),
            new DocumentRootSetupCodeFile($this->documentRoot, $paths->backendDirectory().'/bootstrap.php', $this->logger),
            new ConfiguredInstallationDatabase($this->configuration, $this->logger),
            $this->administrators,
            new SetupCodes(),
            new SetupCodeThrottle(),
            $this->clock,
            $this->logger,
        );
    }
}
