<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Internal\Assembly\OrganizationsAssembly;
use Kcms\Features\Organizations\Domain\Internal\ColoursFailure as PaletteColoursFailure;
use Kcms\Features\Organizations\Domain\Internal\DeleteColourFailure as PaletteDeleteFailure;
use Kcms\Features\Organizations\Domain\Internal\DeleteOrganizationFailure as RegisterDeleteFailure;
use Kcms\Features\Organizations\Domain\Internal\Import\ApplyImportFailure as RunImportFailure;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportFile;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportPlan;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportStep;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportStepKind;
use Kcms\Features\Organizations\Domain\Internal\Import\ImportUnresolved;
use Kcms\Features\Organizations\Domain\Internal\Import\ParseImportFileFailure;
use Kcms\Features\Organizations\Domain\Internal\Import\PlanImportFailure;
use Kcms\Features\Organizations\Domain\Internal\OrganizationFailure as RegisterOrganizationFailure;
use Kcms\Features\Organizations\Domain\Internal\OrganizationSummariesFailure;
use Kcms\Features\Organizations\Domain\Internal\SaveColourFailure as PaletteSaveFailure;
use Kcms\Features\Organizations\Domain\Internal\SaveOrganizationFailure as RegisterSaveFailure;
use Kcms\Features\Organizations\Domain\Model\ColourChoice;
use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\ColourRef;
use Kcms\Features\Organizations\Domain\Model\Colours;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\ImportFileFlaw;
use Kcms\Features\Organizations\Domain\Model\Organization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationLink;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Psr\Log\LoggerInterface;

/**
 * The register of Korporationen (PRD 015): Verbindungen, Ortszirkel, and
 * Ortskartelle with their colours. Seeing the register needs
 * organizations.view; its contact details also need
 * organizations.contacts; changing it or its palette, also by importing a
 * file, needs organizations.manage.
 */
final class OrganizationsFacade
{
    private ?OrganizationsAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly OrganizationReferences $references,
    ) {}

    /**
     * Every organization with its colours and without its contact
     * details, by name.
     */
    #[\NoDiscard]
    public function list(): ListOrganizationsFailure|OrganizationSummaries
    {
        $denied = $this->security->require(OrganizationsPermission::View);
        if (null !== $denied) {
            return new ListOrganizationsDenied($denied->principalIsAnonymous);
        }
        $summaries = $this->assembly()->register()->summaries();
        if ($summaries instanceof OrganizationSummariesFailure) {
            return ListOrganizationsUnavailable::DatabaseFailed;
        }

        return new OrganizationSummaries(array_map(self::summary(...), $summaries));
    }

    /**
     * The organization with the slug, with its colours, history, and
     * texts, and with its contact details only for a caller who holds
     * organizations.contacts.
     */
    #[\NoDiscard]
    public function organization(string $slug): OrganizationFailure|OrganizationView
    {
        $denied = $this->security->require(OrganizationsPermission::View);
        if (null !== $denied) {
            return new OrganizationDenied($denied->principalIsAnonymous);
        }
        $organization = $this->assembly()->register()->organization($slug);
        if ($organization instanceof RegisterOrganizationFailure) {
            return match ($organization) {
                RegisterOrganizationFailure::UnknownOrganization => OrganizationRefused::UnknownOrganization,
                RegisterOrganizationFailure::DatabaseFailed => OrganizationUnavailable::DatabaseFailed,
            };
        }

        return $this->view($organization);
    }

    /**
     * Creates an organization when the ID is null, with a slug made from
     * its name and city, or replaces every field of the organization with
     * the ID, its colours too; its slug stays. Returns the saved
     * organization as its page shows it.
     */
    #[\NoDiscard]
    public function save(?string $id, OrganizationInput $input): OrganizationView|SaveOrganizationFailure
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new SaveOrganizationDenied($denied->principalIsAnonymous);
        }
        $status = OrganizationStatus::tryFrom($input->status);
        if (null === $status) {
            return SaveOrganizationRefused::InvalidStatus;
        }
        $founded = $input->founded;
        $colours = $input->colours;
        $contact = $input->contact;
        $saved = $this->assembly()->register()->save($id, new OrganizationDraft(
            $input->name,
            $input->abbreviation,
            $input->type,
            $input->umbrella,
            $input->umbrellaNumber,
            $input->city,
            new ContactDetails($contact->addressExtra, $contact->street, $contact->postalCode, $contact->locality, $contact->phone, $contact->email),
            $input->website,
            null === $founded ? null : new FoundingDate($founded->year, $founded->month, $founded->day),
            $input->motto,
            $input->colourVerse,
            $input->anthem,
            $input->foxVerse,
            $status,
            $input->motherId,
            $input->mergedIntoId,
            null === $colours ? null : new ColourChoice($colours->stripeIds, $colours->groundId, $colours->percussionTopId, $colours->percussionBottomId),
        ));
        if ($saved instanceof RegisterSaveFailure) {
            return match ($saved) {
                RegisterSaveFailure::UnknownOrganization => SaveOrganizationRefused::UnknownOrganization,
                RegisterSaveFailure::NameMissing => SaveOrganizationRefused::NameMissing,
                RegisterSaveFailure::CityMissing => SaveOrganizationRefused::CityMissing,
                RegisterSaveFailure::InvalidFoundingDate => SaveOrganizationRefused::InvalidFoundingDate,
                RegisterSaveFailure::InvalidColours => SaveOrganizationRefused::InvalidColours,
                RegisterSaveFailure::UnknownColour => SaveOrganizationRefused::UnknownColour,
                RegisterSaveFailure::MotherCycle => SaveOrganizationRefused::MotherCycle,
                RegisterSaveFailure::InvalidMergedInto => SaveOrganizationRefused::InvalidMergedInto,
                RegisterSaveFailure::RandomnessFailed => SaveOrganizationUnavailable::RandomnessFailed,
                RegisterSaveFailure::DatabaseFailed => SaveOrganizationUnavailable::DatabaseFailed,
            };
        }

        return $this->view($saved);
    }

    /**
     * Deletes the organization unless it is the mother of another or
     * another merged into it.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteOrganizationFailure
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new DeleteOrganizationDenied($denied->principalIsAnonymous);
        }
        $deleted = $this->assembly()->register()->delete($id);

        return match ($deleted) {
            null => null,
            RegisterDeleteFailure::UnknownOrganization => DeleteOrganizationRefused::UnknownOrganization,
            RegisterDeleteFailure::StillReferenced => DeleteOrganizationRefused::StillReferenced,
            RegisterDeleteFailure::ReferencesUnavailable => DeleteOrganizationUnavailable::ReferencesUnavailable,
            RegisterDeleteFailure::DatabaseFailed => DeleteOrganizationUnavailable::DatabaseFailed,
        };
    }

    /**
     * Every colour of the palette with its aliases and how many
     * organizations use it, by name.
     */
    #[\NoDiscard]
    public function colours(): ColoursFailure|PaletteView
    {
        $denied = $this->security->require(OrganizationsPermission::View);
        if (null !== $denied) {
            return new ColoursDenied($denied->principalIsAnonymous);
        }
        $colours = $this->assembly()->palette()->colours();
        if ($colours instanceof PaletteColoursFailure) {
            return ColoursUnavailable::DatabaseFailed;
        }

        return new PaletteView(array_map(self::paletteColour(...), $colours));
    }

    /**
     * Creates a colour of the palette when the ID is null, or replaces
     * every field and the aliases of the colour with the ID. Returns the
     * saved colour.
     */
    #[\NoDiscard]
    public function saveColour(?string $id, ColourInput $input): PaletteColourView|SaveColourFailure
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new SaveColourDenied($denied->principalIsAnonymous);
        }
        $saved = $this->assembly()->palette()->save($id, new ColourDraft($input->name, $input->aliases, $input->adjective, $input->invariable, $input->drawing));
        if ($saved instanceof PaletteSaveFailure) {
            return match ($saved) {
                PaletteSaveFailure::UnknownColour => SaveColourRefused::UnknownColour,
                PaletteSaveFailure::NameMissing => SaveColourRefused::NameMissing,
                PaletteSaveFailure::AdjectiveMissing => SaveColourRefused::AdjectiveMissing,
                PaletteSaveFailure::NameTaken => SaveColourRefused::NameTaken,
                PaletteSaveFailure::AliasTaken => SaveColourRefused::AliasTaken,
                PaletteSaveFailure::InvalidDrawing => SaveColourRefused::InvalidDrawing,
                PaletteSaveFailure::RandomnessFailed => SaveColourUnavailable::RandomnessFailed,
                PaletteSaveFailure::DatabaseFailed => SaveColourUnavailable::DatabaseFailed,
            };
        }

        return self::paletteColour($saved);
    }

    /**
     * Deletes the colour of the palette unless an organization uses it.
     */
    #[\NoDiscard]
    public function deleteColour(string $id): ?DeleteColourFailure
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new DeleteColourDenied($denied->principalIsAnonymous);
        }
        $deleted = $this->assembly()->palette()->delete($id);

        return match ($deleted) {
            null => null,
            PaletteDeleteFailure::UnknownColour => DeleteColourRefused::UnknownColour,
            PaletteDeleteFailure::InUse => DeleteColourRefused::InUse,
            PaletteDeleteFailure::DatabaseFailed => DeleteColourUnavailable::DatabaseFailed,
        };
    }

    /**
     * What importing the file in the KCMS format for organizations would
     * do (PRD 015), without saving anything: the organizations it adds,
     * changes, takes over, and leaves unchanged, the colours the palette
     * does not know, and the keys no organization has.
     */
    #[\NoDiscard]
    public function previewImport(string $bytes): ImportPreviewView|PreviewImportFailure
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new PreviewImportDenied($denied->principalIsAnonymous);
        }
        $file = ImportFile::parse($bytes, $this->currentYear());
        if ($file instanceof ParseImportFileFailure) {
            return new PreviewImportInvalid($file->location, self::problem($file->flaw));
        }
        $plan = $this->assembly()->import()->plan($file);
        if ($plan instanceof PlanImportFailure) {
            return PreviewImportUnavailable::DatabaseFailed;
        }

        return self::preview($plan);
    }

    /**
     * Imports the file as previewImport() shows it, in one transaction:
     * the colours the palette does not know, without a drawing colour,
     * then the organizations. Nothing is deleted.
     */
    #[\NoDiscard]
    public function applyImport(string $bytes): ApplyImportFailure|ImportResultView
    {
        $denied = $this->security->require(OrganizationsPermission::Manage);
        if (null !== $denied) {
            return new ApplyImportDenied($denied->principalIsAnonymous);
        }
        $file = ImportFile::parse($bytes, $this->currentYear());
        if ($file instanceof ParseImportFileFailure) {
            return new ApplyImportInvalid($file->location, self::problem($file->flaw));
        }
        $summary = $this->assembly()->import()->apply($file);
        if ($summary instanceof RunImportFailure) {
            return match ($summary) {
                RunImportFailure::RandomnessFailed => ApplyImportUnavailable::RandomnessFailed,
                RunImportFailure::DatabaseFailed => ApplyImportUnavailable::DatabaseFailed,
            };
        }

        return new ImportResultView($summary->added, $summary->changed, $summary->takenOver, $summary->coloursAdded);
    }

    private function currentYear(): int
    {
        return (int) $this->clock->now()->format('Y');
    }

    private static function problem(ImportFileFlaw $flaw): ImportFileProblem
    {
        return match ($flaw) {
            ImportFileFlaw::NotJson => ImportFileProblem::NotJson,
            ImportFileFlaw::UnknownFormat => ImportFileProblem::UnknownFormat,
            ImportFileFlaw::UnsupportedVersion => ImportFileProblem::UnsupportedVersion,
            ImportFileFlaw::MissingField => ImportFileProblem::MissingField,
            ImportFileFlaw::WrongType => ImportFileProblem::WrongType,
            ImportFileFlaw::InvalidValue => ImportFileProblem::InvalidValue,
            ImportFileFlaw::DuplicateKey => ImportFileProblem::DuplicateKey,
        };
    }

    private static function preview(ImportPlan $plan): ImportPreviewView
    {
        $added = [];
        $changed = [];
        $takenOver = [];
        $ambiguous = [];
        $unchanged = 0;
        foreach ($plan->steps as $step) {
            $item = self::item($step);

            switch ($step->kind) {
                case ImportStepKind::Added:
                    $added[] = $item;
                    if ($step->ambiguous) {
                        $ambiguous[] = $item;
                    }

                    break;

                case ImportStepKind::Changed:
                    $changed[] = new ImportChangeView($item, $step->fields);

                    break;

                case ImportStepKind::TakenOver:
                    $takenOver[] = new ImportTakeoverView($item, $step->fields);

                    break;

                case ImportStepKind::Unchanged:
                    ++$unchanged;

                    break;
            }
        }

        return new ImportPreviewView(
            $added,
            $changed,
            $takenOver,
            $ambiguous,
            $unchanged,
            $plan->unknownColours,
            array_map(static fn (ImportUnresolved $unresolved): ImportUnresolvedView => new ImportUnresolvedView($unresolved->key, $unresolved->field, $unresolved->missing), $plan->unresolved),
        );
    }

    private static function item(ImportStep $step): ImportItemView
    {
        return new ImportItemView($step->entry->key, $step->entry->title(), $step->entry->city);
    }

    /**
     * The organization as its page shows it, with its contact details
     * only for a caller who holds organizations.contacts.
     */
    private function view(Organization $organization): OrganizationView
    {
        $founded = $organization->founded;

        return new OrganizationView(
            self::summary($organization->summary),
            null === $founded ? null : new FoundingDateView($founded->year, $founded->month, $founded->day),
            $organization->website,
            $organization->motto,
            $organization->colourVerse,
            $organization->anthem,
            $organization->foxVerse,
            null === $organization->mother ? null : self::link($organization->mother),
            null === $organization->mergedInto ? null : self::link($organization->mergedInto),
            array_map(self::link(...), $organization->daughters),
            array_map(self::link(...), $organization->mergedFrom),
            $this->security->principal()->holds(OrganizationsPermission::Contacts) ? self::contact($organization->contact) : null,
        );
    }

    private static function summary(OrganizationSummary $summary): OrganizationSummaryView
    {
        return new OrganizationSummaryView(
            $summary->id,
            $summary->slug,
            $summary->name,
            $summary->abbreviation,
            $summary->type,
            $summary->city,
            $summary->umbrella,
            $summary->umbrellaNumber,
            $summary->status->value,
            null === $summary->colours ? null : self::coloursOf($summary->colours),
        );
    }

    private static function coloursOf(Colours $colours): ColoursView
    {
        return new ColoursView(
            array_map(self::colour(...), $colours->stripes),
            null === $colours->ground ? null : self::colour($colours->ground),
            null === $colours->percussionTop ? null : self::colour($colours->percussionTop),
            null === $colours->percussionBottom ? null : self::colour($colours->percussionBottom),
        );
    }

    private static function colour(ColourRef $colour): ColourView
    {
        return new ColourView($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing);
    }

    private static function paletteColour(PaletteColour $colour): PaletteColourView
    {
        return new PaletteColourView($colour->id, $colour->name, $colour->aliases, $colour->adjective, $colour->invariable, $colour->drawing, $colour->usage);
    }

    private static function link(OrganizationLink $link): OrganizationLinkView
    {
        return new OrganizationLinkView($link->id, $link->slug, $link->type, $link->name, $link->city);
    }

    private static function contact(ContactDetails $contact): ContactDetailsView
    {
        return new ContactDetailsView($contact->addressExtra, $contact->street, $contact->postalCode, $contact->locality, $contact->phone, $contact->email);
    }

    private function assembly(): OrganizationsAssembly
    {
        return $this->assembly ??= new OrganizationsAssembly($this->persistence, $this->clock, $this->logger, $this->references);
    }
}
