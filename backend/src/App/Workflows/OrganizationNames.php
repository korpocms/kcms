<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaryView;

/**
 * The organizations of the register by the names other features show and
 * offer them by. They are chosen by name, so where organizations share
 * it, those no longer active say so.
 */
final class OrganizationNames
{
    private function __construct() {}

    /**
     * @param list<OrganizationSummaryView> $organizations
     *
     * @return list<string> the names in the order of the organizations
     */
    public static function of(array $organizations): array
    {
        $names = array_map(self::name(...), $organizations);
        $counts = array_count_values($names);

        return array_map(
            static fn (OrganizationSummaryView $organization, string $name): string => $counts[$name] > 1 ? $name.self::statusSuffix($organization->status) : $name,
            $organizations,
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
