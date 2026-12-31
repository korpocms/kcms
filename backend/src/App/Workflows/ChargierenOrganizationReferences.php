<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Chargieren\Domain\PublicApi\IsHostFailure;
use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;

/**
 * The Chargiertermine that name an organization as their host, so the
 * register keeps it. Deleting an organization needs organizations.manage,
 * which lends chargieren.view for this question; the answer says nothing
 * about the dates.
 */
final readonly class ChargierenOrganizationReferences implements OrganizationReferences
{
    public function __construct(
        private ChargierenFacade $chargieren,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function refersTo(string $organizationId): bool|RefersToFailure
    {
        $isHost = $this->security->delegate(OrganizationsPermission::Manage, [ChargierenPermission::View], fn (): bool|IsHostFailure => $this->chargieren->isHost($organizationId));

        return $isHost instanceof DelegateFailure || $isHost instanceof IsHostFailure ? RefersToFailure::Failed : $isHost;
    }
}
