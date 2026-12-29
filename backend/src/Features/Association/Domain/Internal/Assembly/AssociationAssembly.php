<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Association\DataAccess\ConfiguredInstanceAddresses;
use Kcms\Features\Association\DataAccess\ConfiguredTheme;
use Kcms\Features\Association\DataAccess\DoctrineAssociationRepository;
use Kcms\Features\Association\DataAccess\DoctrineWork;
use Kcms\Features\Association\DataAccess\StoredFaviconFiles;
use Kcms\Features\Association\Domain\Internal\AssociationService;
use Kcms\Features\Association\Domain\Internal\Favicons;
use Kcms\Features\Association\Domain\Ports\FaviconFiles;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Association feature (ADR 026).
 */
final class AssociationAssembly
{
    private ?AssociationService $association = null;

    private ?Favicons $favicons = null;

    private ?FaviconFiles $faviconFiles = null;

    /**
     * @param string $storageDirectory the feature's directory in persistent storage (ADR 019)
     */
    public function __construct(
        private readonly ?Persistence $persistence,
        private readonly InstallationConfiguration $configuration,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly string $storageDirectory,
    ) {}

    public function association(): AssociationService
    {
        return $this->association ??= new AssociationService(
            new DoctrineAssociationRepository(new DoctrineWork($this->persistence, $this->logger)),
            new ConfiguredInstanceAddresses($this->configuration, $this->logger),
            $this->faviconFiles(),
            new ConfiguredTheme($this->configuration, $this->logger),
            $this->clock,
            $this->logger,
        );
    }

    public function favicons(): Favicons
    {
        return $this->favicons ??= new Favicons($this->faviconFiles());
    }

    private function faviconFiles(): FaviconFiles
    {
        return $this->faviconFiles ??= new StoredFaviconFiles($this->storageDirectory, $this->logger);
    }
}
