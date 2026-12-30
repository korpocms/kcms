<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\OrganizationSummariesFailure as StoreSummariesFailure;

/**
 * The register of organizations (PRD 015). Permissions are checked by
 * the facade.
 */
final readonly class OrganizationRegister
{
    public function __construct(private OrganizationStore $store) {}

    /**
     * Every organization with its colours, by name.
     *
     * @return list<OrganizationSummary>|OrganizationSummariesFailure
     */
    #[\NoDiscard]
    public function summaries(): array|OrganizationSummariesFailure
    {
        $summaries = $this->store->summaries();

        return $summaries instanceof StoreSummariesFailure ? OrganizationSummariesFailure::DatabaseFailed : $summaries;
    }
}
