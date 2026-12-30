<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Ports;

use Kcms\Features\Organizations\Domain\Model\Organization;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;

/**
 * The stored organizations and the palette of their colours (PRD 015),
 * which the data access layer implements.
 */
interface OrganizationStore
{
    /**
     * Every organization with its colours, by name in the collation's
     * order, then by city.
     *
     * @return list<OrganizationSummary>|OrganizationSummariesFailure
     */
    #[\NoDiscard]
    public function summaries(): array|OrganizationSummariesFailure;

    /**
     * The organization with the slug, with its colours, history, and
     * contact details.
     */
    #[\NoDiscard]
    public function findBySlug(string $slug): FindOrganizationBySlugFailure|Organization;
}
