<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * Every organization of the register, by name.
 */
final readonly class OrganizationSummaries
{
    /**
     * @param list<OrganizationSummaryView> $organizations
     */
    public function __construct(public array $organizations) {}
}
