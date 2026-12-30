<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\DataAccess;

use Kcms\Core\Database\PublicApi\FetchAllFailure;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Organizations\Domain\Model\ColourRef;
use Kcms\Features\Organizations\Domain\Model\Colours;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\OrganizationSummariesFailure;
use Psr\Log\LoggerInterface;

/**
 * The tables of the Organizations feature, read with plain SQL.
 *
 * A failed statement or a stored value that does not parse is logged
 * here, with the details the failures leave out.
 */
final readonly class SqlOrganizationStore implements OrganizationStore
{
    /** The columns of a colour joined as the alias, each prefixed with the alias. */
    private const string COLOUR = '%1$s.id AS %1$s_id, %1$s.name AS %1$s_name, %1$s.adjective AS %1$s_adjective, %1$s.invariable AS %1$s_invariable, %1$s.drawing AS %1$s_drawing';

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
        $rows = $this->fetchAll(
            'Organizations not read',
            'SELECT o.id, o.slug, o.name, o.abbreviation, o.type, o.city, o.umbrella, o.umbrella_number, o.status, '
            .sprintf(self::COLOUR, 'g').', '.sprintf(self::COLOUR, 'pt').', '.sprintf(self::COLOUR, 'pb').'
            FROM organizations_organization o
            LEFT JOIN organizations_colour g ON g.id = o.ground_id
            LEFT JOIN organizations_colour pt ON pt.id = o.percussion_top_id
            LEFT JOIN organizations_colour pb ON pb.id = o.percussion_bottom_id
            ORDER BY o.name, o.city, o.id',
        );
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
}
