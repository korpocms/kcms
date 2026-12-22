<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Association\DataAccess\ConfiguredInstanceAddresses;
use Kcms\Features\Association\DataAccess\DoctrineAssociationRepository;
use Kcms\Features\Association\DataAccess\DoctrineWork;
use Kcms\Features\Association\Domain\Internal\AssociationService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Association feature (ADR 026).
 */
final class AssociationAssembly
{
    private ?AssociationService $association = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly InstallationConfiguration $configuration,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
    ) {}

    public function association(): AssociationService
    {
        return $this->association ??= new AssociationService(
            new DoctrineAssociationRepository(new DoctrineWork($this->persistence, $this->logger)),
            new ConfiguredInstanceAddresses($this->configuration, $this->logger),
            $this->clock,
            $this->logger,
        );
    }
}
