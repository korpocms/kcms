<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Internal\Assembly;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Features\Affiliations\DataAccess\SqlAffiliationStore;
use Kcms\Features\Affiliations\Domain\Internal\AffiliationService;
use Psr\Log\LoggerInterface;

/**
 * Builds the internal objects of the Affiliations feature (ADR 026).
 */
final class AffiliationsAssembly
{
    private ?AffiliationService $affiliations = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    public function affiliations(): AffiliationService
    {
        return $this->affiliations ??= new AffiliationService(new SqlAffiliationStore($this->persistence, $this->logger));
    }
}
