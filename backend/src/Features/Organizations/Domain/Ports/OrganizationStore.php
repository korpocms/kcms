<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Ports;

use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\ImportedOrganization;
use Kcms\Features\Organizations\Domain\Model\Organization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationNode;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Kcms\Features\Organizations\Domain\Model\StoredOrganization;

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

    /**
     * Every organization with its mother and the organization it merged
     * into, by ID.
     *
     * @return array<string, OrganizationNode>|OrganizationNodesFailure
     */
    #[\NoDiscard]
    public function nodes(): array|OrganizationNodesFailure;

    /**
     * The IDs of the palette's colours.
     *
     * @return ColourIdsFailure|list<string>
     */
    #[\NoDiscard]
    public function colourIds(): array|ColourIdsFailure;

    /**
     * Whether an organization has the slug.
     */
    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure;

    /**
     * Creates the organization with the ID and slug, or replaces every
     * field and the stripes of the one with the ID, keeping its slug and
     * where it was imported from, in one transaction.
     */
    #[\NoDiscard]
    public function save(string $id, string $slug, OrganizationDraft $draft): ?SaveOrganizationFailure;

    /**
     * Every organization with every field and where it was imported from,
     * by ID.
     *
     * @return array<string, StoredOrganization>|StoredOrganizationsFailure
     */
    #[\NoDiscard]
    public function storedOrganizations(): array|StoredOrganizationsFailure;

    /**
     * Writes an import in one transaction: first the colours, then the
     * organizations, each with where it was imported from, then their
     * mothers and the organizations they merged into, so they may refer
     * to each other.
     *
     * @param array<string, ColourDraft> $colours       the new colours of the palette by ID
     * @param list<ImportedOrganization> $organizations
     */
    #[\NoDiscard]
    public function import(array $colours, array $organizations): ?ImportOrganizationsFailure;

    /**
     * Deletes the organization with its stripes.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteOrganizationFailure;

    /**
     * Every colour of the palette with its aliases and how many
     * organizations use it, by name in the collation's order.
     *
     * @return ColoursFailure|list<PaletteColour>
     */
    #[\NoDiscard]
    public function colours(): array|ColoursFailure;

    /**
     * Creates the colour with the ID, or replaces every field and the
     * aliases of the one with the ID, in one transaction.
     */
    #[\NoDiscard]
    public function saveColour(string $id, ColourDraft $draft): ?SaveColourFailure;

    /**
     * Deletes the colour with its aliases.
     */
    #[\NoDiscard]
    public function deleteColour(string $id): ?DeleteColourFailure;
}
