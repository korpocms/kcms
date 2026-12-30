<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\DataAccess;

use Doctrine\DBAL\Exception as DbalException;
use Kcms\Core\Database\PublicApi\ExecuteStatementFailure;
use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Organizations\Domain\Model\ColourChoice;
use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\ColourRef;
use Kcms\Features\Organizations\Domain\Model\Colours;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\Organization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationLink;
use Kcms\Features\Organizations\Domain\Model\OrganizationNode;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Kcms\Features\Organizations\Domain\Model\StoredOrganization;
use Kcms\Features\Organizations\Domain\Ports\ColourIdsFailure;
use Kcms\Features\Organizations\Domain\Ports\ColoursFailure;
use Kcms\Features\Organizations\Domain\Ports\DeleteColourFailure;
use Kcms\Features\Organizations\Domain\Ports\DeleteOrganizationFailure;
use Kcms\Features\Organizations\Domain\Ports\FindOrganizationBySlugFailure;
use Kcms\Features\Organizations\Domain\Ports\ImportOrganizationsFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationNodesFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\OrganizationSummariesFailure;
use Kcms\Features\Organizations\Domain\Ports\SaveColourFailure;
use Kcms\Features\Organizations\Domain\Ports\SaveOrganizationFailure;
use Kcms\Features\Organizations\Domain\Ports\SlugTakenFailure;
use Kcms\Features\Organizations\Domain\Ports\StoredOrganizationsFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Organizations feature, read and written with plain
 * SQL.
 *
 * A failed statement or a stored value that does not parse is logged
 * here, with the details the failures leave out.
 */
final readonly class SqlOrganizationStore implements OrganizationStore
{
    /** The columns of a colour joined as the alias, each prefixed with the alias. */
    private const string COLOUR = '%1$s.id AS %1$s_id, %1$s.name AS %1$s_name, %1$s.adjective AS %1$s_adjective, %1$s.invariable AS %1$s_invariable, %1$s.drawing AS %1$s_drawing';

    /** The columns of an organization joined as the alias to link to it, each prefixed with the alias. */
    private const string LINK = '%1$s.id AS %1$s_id, %1$s.slug AS %1$s_slug, %1$s.type AS %1$s_type, %1$s.name AS %1$s_name, %1$s.city AS %1$s_city';

    public function __construct(
        private Persistence $persistence,
        private LoggerInterface $logger,
    ) {}

    /**
     * Reads the organizations with their Grund and Perkussion, and the
     * stripes of all of them, in two queries, however many organizations
     * there are.
     */
    #[\NoDiscard]
    public function summaries(): array|OrganizationSummariesFailure
    {
        $rows = $this->fetchAll('Organizations not read', self::summarySelect().' ORDER BY o.name, o.city, o.id');
        $stripeRows = $this->fetchAll(
            'Stripes not read',
            'SELECT s.organization_id, '.sprintf(self::COLOUR, 'c').'
            FROM organizations_stripe s JOIN organizations_colour c ON c.id = s.colour_id
            ORDER BY s.organization_id, s.position',
        );
        if (null === $rows || null === $stripeRows) {
            return OrganizationSummariesFailure::DatabaseFailed;
        }
        $stripes = [];
        foreach ($stripeRows as $row) {
            $stripes[self::string($row, 'organization_id')][] = self::colourOf($row, 'c') ?? throw new Unrecoverable('a stripe joins its colour: the join is inner');
        }
        $summaries = [];
        foreach ($rows as $row) {
            $summary = $this->summaryOf($row, $stripes[self::string($row, 'id')] ?? []);
            if (null === $summary) {
                return OrganizationSummariesFailure::DatabaseFailed;
            }
            $summaries[] = $summary;
        }

        return $summaries;
    }

    /**
     * Reads the organization with its Grund, Perkussion, mother, and the
     * organization it merged into, then its stripes, daughters, and the
     * organizations merged into it.
     */
    #[\NoDiscard]
    public function findBySlug(string $slug): FindOrganizationBySlugFailure|Organization
    {
        $rows = $this->fetchAll(
            'Organization not read',
            self::summarySelect(
                ', o.address_extra, o.street, o.postal_code, o.locality, o.phone, o.email, o.website,
                o.founded_year, o.founded_month, o.founded_day, o.motto, o.colour_verse, o.anthem, o.fox_verse, '
                .sprintf(self::LINK, 'm').', '.sprintf(self::LINK, 'mi'),
                ' LEFT JOIN organizations_organization m ON m.id = o.mother_id
                LEFT JOIN organizations_organization mi ON mi.id = o.merged_into_id',
            ).' WHERE o.slug = ?',
            [$slug],
        );
        if (null === $rows) {
            return FindOrganizationBySlugFailure::DatabaseFailed;
        }
        $row = $rows[0] ?? null;
        if (null === $row) {
            return FindOrganizationBySlugFailure::NotFound;
        }
        $id = self::string($row, 'id');
        $stripeRows = $this->fetchAll(
            'Stripes not read',
            'SELECT '.sprintf(self::COLOUR, 'c').'
            FROM organizations_stripe s JOIN organizations_colour c ON c.id = s.colour_id
            WHERE s.organization_id = ?
            ORDER BY s.position',
            [$id],
        );
        $daughters = $this->links('Daughters not read', 'mother_id', $id);
        $mergedFrom = $this->links('Merged organizations not read', 'merged_into_id', $id);
        if (null === $stripeRows || null === $daughters || null === $mergedFrom) {
            return FindOrganizationBySlugFailure::DatabaseFailed;
        }
        $stripes = array_map(static fn (array $stripe): ColourRef => self::colourOf($stripe, 'c') ?? throw new Unrecoverable('a stripe joins its colour: the join is inner'), $stripeRows);
        $summary = $this->summaryOf($row, $stripes);
        if (null === $summary) {
            return FindOrganizationBySlugFailure::DatabaseFailed;
        }

        return new Organization(
            $summary,
            self::foundingDateOf($row),
            self::optional($row, 'website'),
            self::optional($row, 'motto'),
            self::optional($row, 'colour_verse'),
            self::optional($row, 'anthem'),
            self::optional($row, 'fox_verse'),
            self::linkOf($row, 'm'),
            self::linkOf($row, 'mi'),
            $daughters,
            $mergedFrom,
            new ContactDetails(
                self::optional($row, 'address_extra'),
                self::optional($row, 'street'),
                self::optional($row, 'postal_code'),
                self::optional($row, 'locality'),
                self::optional($row, 'phone'),
                self::optional($row, 'email'),
            ),
        );
    }

    #[\NoDiscard]
    public function nodes(): array|OrganizationNodesFailure
    {
        $rows = $this->fetchAll('Organization references not read', 'SELECT id, slug, mother_id, merged_into_id FROM organizations_organization');
        if (null === $rows) {
            return OrganizationNodesFailure::DatabaseFailed;
        }
        $nodes = [];
        foreach ($rows as $row) {
            $id = self::string($row, 'id');
            $nodes[$id] = new OrganizationNode($id, self::string($row, 'slug'), self::optional($row, 'mother_id'), self::optional($row, 'merged_into_id'));
        }

        return $nodes;
    }

    #[\NoDiscard]
    public function colourIds(): array|ColourIdsFailure
    {
        $rows = $this->fetchAll('Palette not read', 'SELECT id FROM organizations_colour');

        return null === $rows ? ColourIdsFailure::DatabaseFailed : array_map(static fn (array $row): string => self::string($row, 'id'), $rows);
    }

    #[\NoDiscard]
    public function slugTaken(string $slug): bool|SlugTakenFailure
    {
        $rows = $this->fetchAll('Slug not read', 'SELECT 1 FROM organizations_organization WHERE slug = ? LIMIT 1', [$slug]);

        return null === $rows ? SlugTakenFailure::DatabaseFailed : [] !== $rows;
    }

    /**
     * Writes the organization's row, then replaces its stripes, all in
     * one transaction, so a failed stripe leaves the organization as it
     * was.
     */
    #[\NoDiscard]
    public function save(string $id, string $slug, OrganizationDraft $draft): ?SaveOrganizationFailure
    {
        $saved = $this->transactionally('Organization not saved', fn (): bool => $this->write($id, $slug, $draft));

        return $saved ? null : SaveOrganizationFailure::DatabaseFailed;
    }

    /**
     * Reads every organization with every field, then the stripes of all
     * of them, in two queries.
     */
    #[\NoDiscard]
    public function storedOrganizations(): array|StoredOrganizationsFailure
    {
        $rows = $this->fetchAll(
            'Organizations not read',
            'SELECT id, slug, name, abbreviation, type, umbrella, umbrella_number, city, address_extra, street, postal_code, locality, phone, email,
                website, founded_year, founded_month, founded_day, motto, colour_verse, anthem, fox_verse, status, mother_id, merged_into_id,
                ground_id, percussion_top_id, percussion_bottom_id, import_source, import_key
            FROM organizations_organization',
        );
        $stripeRows = $this->fetchAll('Stripes not read', 'SELECT organization_id, colour_id FROM organizations_stripe ORDER BY organization_id, position');
        if (null === $rows || null === $stripeRows) {
            return StoredOrganizationsFailure::DatabaseFailed;
        }
        $stripes = [];
        foreach ($stripeRows as $row) {
            $stripes[self::string($row, 'organization_id')][] = self::string($row, 'colour_id');
        }
        $organizations = [];
        foreach ($rows as $row) {
            $id = self::string($row, 'id');
            $status = OrganizationStatus::tryFrom(self::string($row, 'status'));
            if (null === $status) {
                $this->logger->error('Organization record corrupt', ['organization' => $id]);

                return StoredOrganizationsFailure::DatabaseFailed;
            }
            $stripeIds = $stripes[$id] ?? [];
            $organizations[$id] = new StoredOrganization($id, self::string($row, 'slug'), self::optional($row, 'import_source'), self::optional($row, 'import_key'), new OrganizationDraft(
                self::string($row, 'name'),
                self::optional($row, 'abbreviation'),
                self::optional($row, 'type'),
                self::optional($row, 'umbrella'),
                self::optional($row, 'umbrella_number'),
                self::string($row, 'city'),
                new ContactDetails(
                    self::optional($row, 'address_extra'),
                    self::optional($row, 'street'),
                    self::optional($row, 'postal_code'),
                    self::optional($row, 'locality'),
                    self::optional($row, 'phone'),
                    self::optional($row, 'email'),
                ),
                self::optional($row, 'website'),
                self::foundingDateOf($row),
                self::optional($row, 'motto'),
                self::optional($row, 'colour_verse'),
                self::optional($row, 'anthem'),
                self::optional($row, 'fox_verse'),
                $status,
                self::optional($row, 'mother_id'),
                self::optional($row, 'merged_into_id'),
                [] === $stripeIds ? null : new ColourChoice($stripeIds, self::optional($row, 'ground_id'), self::optional($row, 'percussion_top_id'), self::optional($row, 'percussion_bottom_id')),
            ));
        }

        return $organizations;
    }

    /**
     * Writes the colours, then every organization without its mother and
     * the organization it merged into, then those, all in one
     * transaction, so an organization may refer to one written after it.
     */
    #[\NoDiscard]
    public function import(array $colours, array $organizations): ?ImportOrganizationsFailure
    {
        $imported = $this->transactionally('Import not saved', function () use ($colours, $organizations): bool {
            foreach ($colours as $id => $colour) {
                if (!$this->writeColour($id, $colour)) {
                    return false;
                }
            }
            foreach ($organizations as $organization) {
                $draft = $organization->draft;
                $unlinked = new OrganizationDraft(
                    $draft->name,
                    $draft->abbreviation,
                    $draft->type,
                    $draft->umbrella,
                    $draft->umbrellaNumber,
                    $draft->city,
                    $draft->contact,
                    $draft->website,
                    $draft->founded,
                    $draft->motto,
                    $draft->colourVerse,
                    $draft->anthem,
                    $draft->foxVerse,
                    $draft->status,
                    null,
                    null,
                    $draft->colours,
                );
                if (!$this->write($organization->id, $organization->slug, $unlinked)
                    || !$this->execute('UPDATE organizations_organization SET import_source = ?, import_key = ? WHERE id = ?', [$organization->importSource, $organization->importKey, $organization->id])) {
                    return false;
                }
            }
            foreach ($organizations as $organization) {
                if (!$this->execute('UPDATE organizations_organization SET mother_id = ?, merged_into_id = ? WHERE id = ?', [$organization->draft->motherId, $organization->draft->mergedIntoId, $organization->id])) {
                    return false;
                }
            }

            return true;
        });

        return $imported ? null : ImportOrganizationsFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function delete(string $id): ?DeleteOrganizationFailure
    {
        if (!$this->execute('DELETE FROM organizations_organization WHERE id = ?', [$id])) {
            $this->logger->error('Organization not deleted', ['organization' => $id]);

            return DeleteOrganizationFailure::DatabaseFailed;
        }

        return null;
    }

    /**
     * Reads the colours with how many organizations use each, then the
     * aliases of all of them, in two queries.
     */
    #[\NoDiscard]
    public function colours(): array|ColoursFailure
    {
        $rows = $this->fetchAll(
            'Palette not read',
            'SELECT c.id, c.name, c.adjective, c.invariable, c.drawing,
                (SELECT COUNT(*) FROM organizations_organization o
                    WHERE o.ground_id = c.id OR o.percussion_top_id = c.id OR o.percussion_bottom_id = c.id
                    OR EXISTS (SELECT 1 FROM organizations_stripe s WHERE s.organization_id = o.id AND s.colour_id = c.id)) AS usage_count
            FROM organizations_colour c
            ORDER BY c.name, c.id',
        );
        $aliasRows = $this->fetchAll('Colour aliases not read', 'SELECT alias, colour_id FROM organizations_colour_alias ORDER BY alias');
        if (null === $rows || null === $aliasRows) {
            return ColoursFailure::DatabaseFailed;
        }
        $aliases = [];
        foreach ($aliasRows as $row) {
            $aliases[self::string($row, 'colour_id')][] = self::string($row, 'alias');
        }

        return array_map(static fn (array $row): PaletteColour => new PaletteColour(
            self::string($row, 'id'),
            self::string($row, 'name'),
            $aliases[self::string($row, 'id')] ?? [],
            self::string($row, 'adjective'),
            '1' === self::string($row, 'invariable'),
            self::optional($row, 'drawing'),
            (int) self::string($row, 'usage_count'),
        ), $rows);
    }

    /**
     * Writes the colour's row, then replaces its aliases, all in one
     * transaction.
     */
    #[\NoDiscard]
    public function saveColour(string $id, ColourDraft $draft): ?SaveColourFailure
    {
        $saved = $this->transactionally('Colour not saved', fn (): bool => $this->writeColour($id, $draft));

        return $saved ? null : SaveColourFailure::DatabaseFailed;
    }

    #[\NoDiscard]
    public function deleteColour(string $id): ?DeleteColourFailure
    {
        if (!$this->execute('DELETE FROM organizations_colour WHERE id = ?', [$id])) {
            $this->logger->error('Colour not deleted', ['colour' => $id]);

            return DeleteColourFailure::DatabaseFailed;
        }

        return null;
    }

    /**
     * Writes the organization's row, keeping where it was imported from,
     * then replaces its stripes; the caller runs it in a transaction.
     *
     * @return bool false if a statement failed, which is logged
     */
    private function write(string $id, string $slug, OrganizationDraft $draft): bool
    {
        $contact = $draft->contact;
        $founded = $draft->founded;
        $colours = $draft->colours;
        $written = $this->execute(
            'INSERT INTO organizations_organization (id, slug, name, abbreviation, type, umbrella, umbrella_number, city,
                address_extra, street, postal_code, locality, phone, email, website, founded_year, founded_month, founded_day,
                motto, colour_verse, anthem, fox_verse, status, mother_id, merged_into_id, ground_id, percussion_top_id, percussion_bottom_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE name = VALUES(name), abbreviation = VALUES(abbreviation), type = VALUES(type), umbrella = VALUES(umbrella),
                umbrella_number = VALUES(umbrella_number), city = VALUES(city), address_extra = VALUES(address_extra), street = VALUES(street),
                postal_code = VALUES(postal_code), locality = VALUES(locality), phone = VALUES(phone), email = VALUES(email), website = VALUES(website),
                founded_year = VALUES(founded_year), founded_month = VALUES(founded_month), founded_day = VALUES(founded_day), motto = VALUES(motto),
                colour_verse = VALUES(colour_verse), anthem = VALUES(anthem), fox_verse = VALUES(fox_verse), status = VALUES(status),
                mother_id = VALUES(mother_id), merged_into_id = VALUES(merged_into_id), ground_id = VALUES(ground_id),
                percussion_top_id = VALUES(percussion_top_id), percussion_bottom_id = VALUES(percussion_bottom_id)',
            [
                $id, $slug, $draft->name, $draft->abbreviation, $draft->type, $draft->umbrella, $draft->umbrellaNumber, $draft->city,
                $contact->addressExtra, $contact->street, $contact->postalCode, $contact->locality, $contact->phone, $contact->email, $draft->website,
                $founded?->year, $founded?->month, $founded?->day,
                $draft->motto, $draft->colourVerse, $draft->anthem, $draft->foxVerse, $draft->status->value, $draft->motherId, $draft->mergedIntoId,
                $colours?->groundId, $colours?->percussionTopId, $colours?->percussionBottomId,
            ],
        );
        if (!$written || !$this->execute('DELETE FROM organizations_stripe WHERE organization_id = ?', [$id])) {
            return false;
        }
        foreach ($colours->stripeIds ?? [] as $position => $colourId) {
            if (!$this->execute('INSERT INTO organizations_stripe (organization_id, position, colour_id) VALUES (?, ?, ?)', [$id, $position, $colourId])) {
                return false;
            }
        }

        return true;
    }

    /**
     * Writes the colour's row, then replaces its aliases; the caller runs
     * it in a transaction.
     *
     * @return bool false if a statement failed, which is logged
     */
    private function writeColour(string $id, ColourDraft $draft): bool
    {
        $written = $this->execute(
            'INSERT INTO organizations_colour (id, name, adjective, invariable, drawing) VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE name = VALUES(name), adjective = VALUES(adjective), invariable = VALUES(invariable), drawing = VALUES(drawing)',
            [$id, $draft->name, $draft->adjective, $draft->invariable ? 1 : 0, $draft->drawing],
        );
        if (!$written || !$this->execute('DELETE FROM organizations_colour_alias WHERE colour_id = ?', [$id])) {
            return false;
        }
        foreach ($draft->aliases as $alias) {
            if (!$this->execute('INSERT INTO organizations_colour_alias (alias, colour_id) VALUES (?, ?)', [$alias, $id])) {
                return false;
            }
        }

        return true;
    }

    /**
     * The statement that reads organizations with their Grund and
     * Perkussion, before its WHERE and ORDER BY clauses.
     *
     * @param string $columns further columns, each after a comma
     * @param string $joins   further joins
     */
    private static function summarySelect(string $columns = '', string $joins = ''): string
    {
        return 'SELECT o.id, o.slug, o.name, o.abbreviation, o.type, o.city, o.umbrella, o.umbrella_number, o.status, '
            .sprintf(self::COLOUR, 'g').', '.sprintf(self::COLOUR, 'pt').', '.sprintf(self::COLOUR, 'pb').$columns.'
            FROM organizations_organization o
            LEFT JOIN organizations_colour g ON g.id = o.ground_id
            LEFT JOIN organizations_colour pt ON pt.id = o.percussion_top_id
            LEFT JOIN organizations_colour pb ON pb.id = o.percussion_bottom_id'.$joins;
    }

    /**
     * The organizations whose column refers to the organization, by name.
     *
     * @param 'merged_into_id'|'mother_id' $column
     *
     * @return null|list<OrganizationLink> null if the query failed, which is logged
     */
    private function links(string $action, string $column, string $id): ?array
    {
        $rows = $this->fetchAll(
            $action,
            'SELECT '.sprintf(self::LINK, 'l').' FROM organizations_organization l WHERE l.'.$column.' = ? ORDER BY l.name, l.city, l.id',
            [$id],
        );

        return null === $rows ? null : array_map(static fn (array $row): OrganizationLink => self::linkOf($row, 'l') ?? throw new Unrecoverable('a selected organization has an ID: the column is the primary key'), $rows);
    }

    /**
     * The organization joined as the alias, or null where the join found none.
     *
     * @param array<string, mixed> $row
     */
    private static function linkOf(array $row, string $alias): ?OrganizationLink
    {
        $id = self::optional($row, $alias.'_id');

        return null === $id ? null : new OrganizationLink(
            $id,
            self::string($row, $alias.'_slug'),
            self::optional($row, $alias.'_type'),
            self::string($row, $alias.'_name'),
            self::string($row, $alias.'_city'),
        );
    }

    /**
     * The founding date, or null without a founding year. A month or day
     * without the parts above it is left out.
     *
     * @param array<string, mixed> $row
     */
    private static function foundingDateOf(array $row): ?FoundingDate
    {
        $year = self::optional($row, 'founded_year');
        if (null === $year) {
            return null;
        }
        $month = self::optional($row, 'founded_month');
        $day = null === $month ? null : self::optional($row, 'founded_day');

        return new FoundingDate((int) $year, null === $month ? null : (int) $month, null === $day ? null : (int) $day);
    }

    /**
     * An organization with its colours, or null if its status does not
     * parse, which is logged. Without stripes it has no colours.
     *
     * @param array<string, mixed> $row
     * @param list<ColourRef>      $stripes
     */
    private function summaryOf(array $row, array $stripes): ?OrganizationSummary
    {
        $status = OrganizationStatus::tryFrom(self::string($row, 'status'));
        if (null === $status) {
            $this->logger->error('Organization record corrupt', ['organization' => $row['id'] ?? null]);

            return null;
        }

        return new OrganizationSummary(
            self::string($row, 'id'),
            self::string($row, 'slug'),
            self::string($row, 'name'),
            self::optional($row, 'abbreviation'),
            self::optional($row, 'type'),
            self::string($row, 'city'),
            self::optional($row, 'umbrella'),
            self::optional($row, 'umbrella_number'),
            $status,
            [] === $stripes ? null : new Colours($stripes, self::colourOf($row, 'g'), self::colourOf($row, 'pt'), self::colourOf($row, 'pb')),
        );
    }

    /**
     * The colour joined as the alias, or null where the join found none.
     *
     * @param array<string, mixed> $row
     */
    private static function colourOf(array $row, string $alias): ?ColourRef
    {
        $id = self::optional($row, $alias.'_id');

        return null === $id ? null : new ColourRef(
            $id,
            self::string($row, $alias.'_name'),
            self::string($row, $alias.'_adjective'),
            '1' === self::string($row, $alias.'_invariable'),
            self::optional($row, $alias.'_drawing'),
        );
    }

    /**
     * A column the queries above select and the schema declares NOT NULL.
     *
     * @param array<string, mixed> $row
     */
    private static function string(array $row, string $column): string
    {
        $value = $row[$column] ?? null;
        if (!is_scalar($value)) {
            throw new Unrecoverable("the column {$column} of a selected row is a scalar value: the query selects it and the schema declares it NOT NULL");
        }

        return (string) $value;
    }

    /**
     * A nullable column the queries above select.
     *
     * @param array<string, mixed> $row
     */
    private static function optional(array $row, string $column): ?string
    {
        $value = $row[$column] ?? null;

        return is_scalar($value) ? (string) $value : null;
    }

    /**
     * @param string                $action     what failed, for the log, such as "Organizations not read"
     * @param list<null|int|string> $parameters
     *
     * @return null|list<array<string, mixed>> null if the query failed, which is logged
     */
    private function fetchAll(string $action, string $sql, array $parameters = []): ?array
    {
        $rows = $this->persistence->fetchAll($sql, $parameters);
        if ($rows instanceof FetchAllFailure) {
            $this->logger->error($action, ['failure' => $rows]);

            return null;
        }

        return $rows;
    }

    /**
     * Runs the statement, whose failure is logged with the work's action.
     *
     * @param list<null|int|string> $parameters
     *
     * @return bool false if the statement failed, which is logged
     */
    private function execute(string $sql, array $parameters): bool
    {
        $affected = $this->persistence->executeStatement($sql, $parameters);
        if ($affected instanceof ExecuteStatementFailure) {
            $this->logger->error('Statement failed', ['failure' => $affected]);

            return false;
        }

        return true;
    }

    /**
     * Runs the work in a transaction, committed if it returns true and
     * rolled back otherwise.
     *
     * @param string           $action what failed, for the log, such as "Organization not saved"
     * @param \Closure(): bool $work
     */
    private function transactionally(string $action, \Closure $work): bool
    {
        $connection = $this->persistence->connection();

        try {
            $connection->beginTransaction();
        } catch (DbalException $e) {
            $this->logger->error($action, ['exception' => $e]);

            return false;
        }

        try {
            if (!$work()) {
                $this->logger->error($action);
                $this->rollBack();

                return false;
            }
            $connection->commit();
        } catch (DbalException $e) {
            $this->logger->error($action, ['exception' => $e]);
            $this->rollBack();

            return false;
        }

        return true;
    }

    private function rollBack(): void
    {
        $connection = $this->persistence->connection();
        if (!$connection->isTransactionActive()) {
            return;
        }

        try {
            $connection->rollBack();
        } catch (DbalException $e) {
            $this->logger->error('Transaction not rolled back', ['exception' => $e]);
        }
    }
}
