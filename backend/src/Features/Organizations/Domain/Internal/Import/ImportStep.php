<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Model\StoredOrganization;

/**
 * What an import does with one entry of the file: the organization it
 * changes, leaves, or takes over, null for one it adds; whether an added
 * one is ambiguous, as more than one organization without a source has
 * its name and city; and the fields that change, for a changed one, or
 * that it clears, for one taken over, in the order of ImportPlan::FIELDS.
 */
final readonly class ImportStep
{
    /**
     * @param list<string> $fields
     */
    public function __construct(
        public ImportStepKind $kind,
        public ImportEntry $entry,
        public ?StoredOrganization $target,
        public bool $ambiguous,
        public array $fields,
    ) {}
}
