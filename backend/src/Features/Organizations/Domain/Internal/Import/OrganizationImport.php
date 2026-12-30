<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Internal\ColourPalette;
use Kcms\Features\Organizations\Domain\Internal\GenerateUuidFailure;
use Kcms\Features\Organizations\Domain\Internal\Uuid;
use Kcms\Features\Organizations\Domain\Ports\ColoursFailure;
use Kcms\Features\Organizations\Domain\Ports\ImportOrganizationsFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\StoredOrganizationsFailure;

/**
 * Imports organizations from a file (PRD 015): plans what the file does
 * to the register, and writes that plan. Permissions are checked by the
 * facade.
 */
final readonly class OrganizationImport
{
    public function __construct(private OrganizationStore $store) {}

    /**
     * What importing the file would do, without writing anything.
     */
    #[\NoDiscard]
    public function plan(ImportFile $file): ImportPlan|PlanImportFailure
    {
        $stored = $this->store->storedOrganizations();
        $palette = $this->store->colours();
        if ($stored instanceof StoredOrganizationsFailure || $palette instanceof ColoursFailure) {
            return PlanImportFailure::DatabaseFailed;
        }

        return ImportPlan::of($stored, $palette, $file);
    }

    /**
     * Plans the import of the file as plan() does and writes it in one
     * transaction: the unknown colours, without a drawing colour, then
     * the organizations, then their references to each other.
     */
    #[\NoDiscard]
    public function apply(ImportFile $file): ApplyImportFailure|ImportSummary
    {
        $plan = $this->plan($file);
        if ($plan instanceof PlanImportFailure) {
            return ApplyImportFailure::DatabaseFailed;
        }
        $colourIds = [];
        foreach ($plan->unknownColours as $name) {
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return ApplyImportFailure::RandomnessFailed;
            }
            $colourIds[ColourPalette::fold($name)] = $id;
        }
        $organizationIds = [];
        $counts = [ImportStepKind::Added->name => 0, ImportStepKind::Changed->name => 0, ImportStepKind::TakenOver->name => 0, ImportStepKind::Unchanged->name => 0];
        foreach ($plan->steps as $step) {
            ++$counts[$step->kind->name];
            if (ImportStepKind::Added !== $step->kind) {
                continue;
            }
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return ApplyImportFailure::RandomnessFailed;
            }
            $organizationIds[ColourPalette::fold($step->entry->key)] = $id;
        }
        $imported = $this->store->import($plan->newColours($colourIds), $plan->writes($colourIds, $organizationIds));
        if ($imported instanceof ImportOrganizationsFailure) {
            return ApplyImportFailure::DatabaseFailed;
        }

        return new ImportSummary($counts[ImportStepKind::Added->name], $counts[ImportStepKind::Changed->name], $counts[ImportStepKind::TakenOver->name], $plan->unknownColours);
    }
}
