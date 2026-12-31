<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * A member's membership in another association.
 */
final readonly class AffiliationView
{
    /**
     * @param list<StepView> $steps by semester
     */
    public function __construct(
        public string $id,
        public OrganizationView $organization,
        public array $steps,
    ) {}
}
