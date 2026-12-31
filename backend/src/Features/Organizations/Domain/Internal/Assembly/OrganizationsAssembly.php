<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Assembly;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Organizations\DataAccess\SqlOrganizationStore;
use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Internal\ColourPalette;
use Kcms\Features\Organizations\Domain\Internal\Import\OrganizationImport;
use Kcms\Features\Organizations\Domain\Internal\OrganizationRegister;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Organizations feature (ADR 026).
 */
final class OrganizationsAssembly
{
    private ?OrganizationStore $store = null;

    private ?OrganizationRegister $register = null;

    private ?ColourPalette $palette = null;

    private ?OrganizationImport $import = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly LoggerInterface $logger,
        private readonly OrganizationReferences $references,
    ) {}

    public function register(): OrganizationRegister
    {
        return $this->register ??= new OrganizationRegister($this->store(), $this->clock, $this->references);
    }

    public function palette(): ColourPalette
    {
        return $this->palette ??= new ColourPalette($this->store());
    }

    public function import(): OrganizationImport
    {
        return $this->import ??= new OrganizationImport($this->store());
    }

    private function store(): OrganizationStore
    {
        return $this->store ??= new SqlOrganizationStore($this->persistence, $this->logger);
    }
}
