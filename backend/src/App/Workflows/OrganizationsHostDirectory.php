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
 * organizations.view for reading the names. Hosts are chosen by name, so
 * where organizations share it, those no longer active say so.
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

        $names = array_map(self::name(...), $organizations->organizations);
        $counts = array_count_values($names);

        return array_map(
            static fn (OrganizationSummaryView $organization, string $name): DirectoryHost => new DirectoryHost(
                $organization->id,
                $counts[$name] > 1 ? $name.self::statusSuffix($organization->status) : $name,
            ),
            $organizations->organizations,
            $names,
        );
    }

    /**
     * The name with type and city, such as "KStV Askania-Burgundia Bonn".
     */
    private static function name(OrganizationSummaryView $organization): string
    {
        return implode(' ', array_filter([$organization->type, $organization->name, $organization->city], static fn (?string $part): bool => null !== $part && '' !== $part));
    }

    /**
     * What tells an organization from an active one of the same name, such
     * as " (aufgelöst)"; empty for an active one.
     */
    private static function statusSuffix(string $status): string
    {
        return match ($status) {
            'suspended' => ' (vertagt)',
            'dissolved' => ' (aufgelöst)',
            'merged' => ' (fusioniert)',
            default => '',
        };
    }
}
