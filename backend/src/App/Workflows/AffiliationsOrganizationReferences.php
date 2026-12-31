<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsFacade;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Affiliations\Domain\PublicApi\RefersToFailure as AffiliationsRefersToFailure;
use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;

/**
 * The memberships that name an organization (PRD 017), so the register
 * keeps it. Deleting an organization needs organizations.manage, which
 * lends affiliations.all.view for this question; the answer says nothing
 * about the members.
 */
final readonly class AffiliationsOrganizationReferences implements OrganizationReferences
{
    public function __construct(
        private AffiliationsFacade $affiliations,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $refers = $this->security->delegate(OrganizationsPermission::Manage, [AffiliationsPermission::AllView], fn (): AffiliationsRefersToFailure|bool => $this->affiliations->refersTo($organizationId));

        return $refers instanceof DelegateFailure || $refers instanceof AffiliationsRefersToFailure ? RefersToFailure::Failed : $refers;
    }
}
