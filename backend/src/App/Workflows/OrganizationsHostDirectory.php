<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryHost;
use Kcms\Features\Chargieren\Domain\Extensions\HostDirectory;
use Kcms\Features\Chargieren\Domain\Extensions\HostsFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsFailure;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaries;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaryView;

/**
 * The organizations of the register as hosts for the Chargieren feature.
 * Whoever sees a Chargiertermin sees the name of its host (PRD 016), so
 * chargieren.view, which chargieren.manage includes, lends
 * organizations.view for reading the names.
 */
final readonly class OrganizationsHostDirectory implements HostDirectory
{
    public function __construct(
        private OrganizationsFacade $organizations,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function hosts(): array|HostsFailure
    {
        $organizations = $this->security->delegate(ChargierenPermission::View, [OrganizationsPermission::View], fn (): ListOrganizationsFailure|OrganizationSummaries => $this->organizations->list());
        if ($organizations instanceof DelegateFailure || $organizations instanceof ListOrganizationsFailure) {
            return HostsFailure::Failed;
        }

        return array_map(
            static fn (OrganizationSummaryView $organization): DirectoryHost => new DirectoryHost(
                $organization->id,
                implode(' ', array_filter([$organization->type, $organization->name, $organization->city], static fn (?string $part): bool => null !== $part && '' !== $part)),
            ),
            $organizations->organizations,
        );
    }
}
