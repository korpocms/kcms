<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Extensions;

/**
 * What refers to organizations outside the register, such as dates they
 * host or the memberships of members. The register keeps an organization
 * while something does. The app layer implements it with the features that
 * hold the references.
 */
interface OrganizationReferences
{
    /**
     * Whether anything refers to the organization.
     */
    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure;
}
