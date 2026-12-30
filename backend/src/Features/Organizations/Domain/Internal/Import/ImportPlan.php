<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Organizations\Domain\Internal\ColourPalette;
use Kcms\Features\Organizations\Domain\Internal\Slug;
use Kcms\Features\Organizations\Domain\Model\ColourChoice;
use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\ImportedOrganization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Kcms\Features\Organizations\Domain\Model\StoredOrganization;

/**
 * What importing a file does to the register (PRD 015), worked out from
 * the file and what is stored, without writing anything.
 *
 * An entry updates the organization imported earlier from the same
 * source with its key: a field the file fills replaces the stored value,
 * and a field it leaves empty keeps it; colours count as one field.
 * Otherwise it takes over the one organization without a source that has
 * its name and city, ignoring case and ß as ss, whose every field the
 * file then replaces, clearing those it leaves empty. Otherwise, and when
 * more than one organization could be taken over, it adds a new one.
 * Names and keys are compared as the database compares them.
 */
final readonly class ImportPlan
{
    /** The fields of an organization, in the order an import names them. */
    public const array FIELDS = [
        'name', 'abbreviation', 'type', 'umbrella', 'umbrellaNumber', 'city', 'addressExtra', 'street', 'postalCode', 'locality', 'phone', 'email',
        'website', 'founded', 'motto', 'colourVerse', 'anthem', 'foxVerse', 'status', 'mother', 'mergedInto', 'colours',
    ];

    /**
     * Stands in front of a colour or an organization that has no ID yet,
     * while the plan compares; such a value differs from every stored ID.
     */
    private const string PENDING = "\0";

    /**
     * @param list<ImportStep>                  $steps          one per entry, in the order of the file
     * @param list<string>                      $unknownColours the colours the palette does not know, as the file first spells them
     * @param list<ImportUnresolved>            $unresolved
     * @param array<string, StoredOrganization> $stored         every organization by ID
     * @param array<string, string>             $colourIds      the palette's colours by every folded name and alias
     * @param array<string, StoredOrganization> $imported       the organizations imported earlier from the file's source, by folded key
     * @param array<string, string>             $targetIds      the IDs of the organizations the entries change or take over, by folded key
     * @param array<string, true>               $fileKeys       the folded keys of the file's entries
     */
    private function __construct(
        public string $source,
        public array $steps,
        public array $unknownColours,
        public array $unresolved,
        private array $stored,
        private array $colourIds,
        private array $imported,
        private array $targetIds,
        private array $fileKeys,
    ) {}

    /**
     * @param array<string, StoredOrganization> $stored  every organization by ID
     * @param list<PaletteColour>               $palette
     */
    public static function of(array $stored, array $palette, ImportFile $file): self
    {
        $source = ColourPalette::fold($file->source);
        $imported = [];
        $handMade = [];
        foreach ($stored as $organization) {
            if (null === $organization->importSource) {
                $handMade[self::nameAndCity($organization->draft->name, $organization->draft->city)][] = $organization;
            } elseif (null !== $organization->importKey && ColourPalette::fold($organization->importSource) === $source) {
                $imported[ColourPalette::fold($organization->importKey)] = $organization;
            }
        }
        $colourIds = [];
        foreach ($palette as $colour) {
            foreach ([$colour->name, ...$colour->aliases] as $spelling) {
                $colourIds[ColourPalette::fold($spelling)] = $colour->id;
            }
        }

        // First who each entry is, so the entries may refer to each other.
        $targets = [];
        $targetIds = [];
        $claimed = [];
        $fileKeys = [];
        foreach ($file->entries as $index => $entry) {
            $key = ColourPalette::fold($entry->key);
            $fileKeys[$key] = true;
            $target = $imported[$key] ?? null;
            $kind = ImportStepKind::Changed;
            $ambiguous = false;
            if (null === $target) {
                $candidates = $handMade[self::nameAndCity($entry->name, $entry->city)] ?? [];
                $candidate = 1 === count($candidates) ? $candidates[0] : null;
                if (null !== $candidate && !isset($claimed[$candidate->id])) {
                    $target = $candidate;
                    $kind = ImportStepKind::TakenOver;
                    $claimed[$candidate->id] = true;
                } else {
                    $kind = ImportStepKind::Added;
                    $ambiguous = [] !== $candidates;
                }
            }
            if (null !== $target) {
                $targetIds[$key] = $target->id;
            }
            $targets[$index] = [$kind, $target, $ambiguous];
        }

        $plan = new self($file->source, [], [], [], $stored, $colourIds, $imported, $targetIds, $fileKeys);
        $steps = [];
        foreach ($file->entries as $index => $entry) {
            [$kind, $target, $ambiguous] = $targets[$index];
            $fields = [];
            if (null !== $target) {
                $before = self::values($target->draft);
                $after = self::values($plan->draft($entry, $kind, $target, [], []));
                foreach (self::FIELDS as $field) {
                    $differs = $before[$field] !== $after[$field];
                    if (ImportStepKind::TakenOver === $kind ? null !== $before[$field] && null === $after[$field] : $differs) {
                        $fields[] = $field;
                    }
                }
                if (ImportStepKind::Changed === $kind && [] === $fields) {
                    $kind = ImportStepKind::Unchanged;
                }
            }
            $steps[] = new ImportStep($kind, $entry, $target, $ambiguous, $fields);
        }

        return new self($file->source, $steps, self::unknownColours($file, $colourIds), self::unresolved($file, $fileKeys, $imported), $stored, $colourIds, $imported, $targetIds, $fileKeys);
    }

    /**
     * The organizations to write, each but those left unchanged, with the
     * IDs of the new colours and organizations, and a slug made from the
     * name and city for each new organization, as saving makes it.
     *
     * @param array<string, string> $newColourIds       the IDs of the unknown colours, by folded name
     * @param array<string, string> $newOrganizationIds the IDs of the added organizations, by folded key
     *
     * @return list<ImportedOrganization>
     */
    public function writes(array $newColourIds, array $newOrganizationIds): array
    {
        $taken = [];
        foreach ($this->stored as $organization) {
            $taken[$organization->slug] = true;
        }
        $writes = [];
        foreach ($this->steps as $step) {
            if (ImportStepKind::Unchanged === $step->kind) {
                continue;
            }
            $entry = $step->entry;
            $draft = $this->draft($entry, $step->kind, $step->target, $newColourIds, $newOrganizationIds);
            if (null === $step->target) {
                $slug = Slug::of($entry->name, $entry->city);
                $candidate = $slug;
                for ($number = 2; isset($taken[$candidate]); ++$number) {
                    $candidate = Slug::numbered($slug, $number);
                }
                $taken[$candidate] = true;
                $id = $newOrganizationIds[ColourPalette::fold($entry->key)] ?? throw new Unrecoverable('the caller gives every added entry a new ID');
                $writes[] = new ImportedOrganization($id, $candidate, true, $this->source, $entry->key, $draft);
            } else {
                $writes[] = new ImportedOrganization($step->target->id, $step->target->slug, false, $this->source, $entry->key, $draft);
            }
        }

        return $writes;
    }

    /**
     * The colours to add to the palette by their new IDs: named as the
     * file first spells them, the adjective in lower case, without a
     * drawing colour.
     *
     * @param array<string, string> $newColourIds by folded name
     *
     * @return array<string, ColourDraft>
     */
    public function newColours(array $newColourIds): array
    {
        $colours = [];
        foreach ($this->unknownColours as $name) {
            $id = $newColourIds[ColourPalette::fold($name)] ?? null;
            if (null !== $id) {
                $colours[$id] = new ColourDraft($name, [], mb_strtolower($name), false, null);
            }
        }

        return $colours;
    }

    /**
     * Every field of the organization as the import leaves it.
     *
     * @param array<string, string> $newColourIds       by folded name
     * @param array<string, string> $newOrganizationIds by folded key
     */
    private function draft(ImportEntry $entry, ImportStepKind $kind, ?StoredOrganization $target, array $newColourIds, array $newOrganizationIds): OrganizationDraft
    {
        // Updating keeps what the file leaves empty; taking over and adding do not.
        $kept = ImportStepKind::Changed === $kind || ImportStepKind::Unchanged === $kind ? $target?->draft : null;
        $contact = $kept?->contact;
        $status = $entry->status ?? $kept->status ?? OrganizationStatus::Active;
        $colours = $entry->colours;
        $mergedInto = $this->link($entry->mergedInto, $kept?->mergedIntoId, $target?->draft->mergedIntoId, $newOrganizationIds);

        return new OrganizationDraft(
            $entry->name,
            $entry->abbreviation ?? $kept?->abbreviation,
            $entry->type ?? $kept?->type,
            $entry->umbrella ?? $kept?->umbrella,
            $entry->umbrellaNumber ?? $kept?->umbrellaNumber,
            $entry->city,
            new ContactDetails(
                $entry->addressExtra ?? $contact?->addressExtra,
                $entry->street ?? $contact?->street,
                $entry->postalCode ?? $contact?->postalCode,
                $entry->locality ?? $contact?->locality,
                $entry->phone ?? $contact?->phone,
                $entry->email ?? $contact?->email,
            ),
            $entry->website ?? $kept?->website,
            $entry->founded ?? $kept?->founded,
            $entry->motto ?? $kept?->motto,
            $entry->colourVerse ?? $kept?->colourVerse,
            $entry->anthem ?? $kept?->anthem,
            $entry->foxVerse ?? $kept?->foxVerse,
            $status,
            $this->link($entry->mother, $kept?->motherId, $target?->draft->motherId, $newOrganizationIds),
            // Only a merged organization names the one it merged into.
            OrganizationStatus::Merged === $status ? $mergedInto : null,
            null === $colours ? $kept?->colours : new ColourChoice(
                array_map(fn (string $name): string => $this->colourId($name, $newColourIds), $colours->stripes),
                null === $colours->ground ? null : $this->colourId($colours->ground, $newColourIds),
                null === $colours->percussionTop ? null : $this->colourId($colours->percussionTop, $newColourIds),
                null === $colours->percussionBottom ? null : $this->colourId($colours->percussionBottom, $newColourIds),
            ),
        );
    }

    /**
     * The ID of the organization the key names: of the entry with the key
     * in the file, or of the one imported earlier from the source with
     * it. Without a key, the kept ID; for a key no organization has, the
     * stored ID, which stays as it is.
     *
     * @param array<string, string> $newOrganizationIds by folded key
     */
    private function link(?string $key, ?string $kept, ?string $stored, array $newOrganizationIds): ?string
    {
        if (null === $key) {
            return $kept;
        }
        $folded = ColourPalette::fold($key);
        if (isset($this->fileKeys[$folded])) {
            return $this->targetIds[$folded] ?? $newOrganizationIds[$folded] ?? self::PENDING.$folded;
        }

        return $this->imported[$folded]->id ?? $stored;
    }

    /**
     * @param array<string, string> $newColourIds by folded name
     */
    private function colourId(string $name, array $newColourIds): string
    {
        $folded = ColourPalette::fold($name);

        return $this->colourIds[$folded] ?? $newColourIds[$folded] ?? self::PENDING.$folded;
    }

    /**
     * The fields of the organization as an import compares them.
     *
     * @return array<string, null|int|list<null|int|list<string>|string>|string>
     */
    private static function values(OrganizationDraft $draft): array
    {
        $contact = $draft->contact;
        $founded = $draft->founded;
        $colours = $draft->colours;

        return [
            'name' => $draft->name,
            'abbreviation' => $draft->abbreviation,
            'type' => $draft->type,
            'umbrella' => $draft->umbrella,
            'umbrellaNumber' => $draft->umbrellaNumber,
            'city' => $draft->city,
            'addressExtra' => $contact->addressExtra,
            'street' => $contact->street,
            'postalCode' => $contact->postalCode,
            'locality' => $contact->locality,
            'phone' => $contact->phone,
            'email' => $contact->email,
            'website' => $draft->website,
            'founded' => null === $founded ? null : [$founded->year, $founded->month, $founded->day],
            'motto' => $draft->motto,
            'colourVerse' => $draft->colourVerse,
            'anthem' => $draft->anthem,
            'foxVerse' => $draft->foxVerse,
            'status' => $draft->status->value,
            'mother' => $draft->motherId,
            'mergedInto' => $draft->mergedIntoId,
            'colours' => null === $colours ? null : [$colours->stripeIds, $colours->groundId, $colours->percussionTopId, $colours->percussionBottomId],
        ];
    }

    /**
     * @param array<string, string> $colourIds by folded name
     *
     * @return list<string>
     */
    private static function unknownColours(ImportFile $file, array $colourIds): array
    {
        $unknown = [];
        foreach ($file->entries as $entry) {
            foreach ($entry->colours?->names() ?? [] as $name) {
                $folded = ColourPalette::fold($name);
                if (!isset($colourIds[$folded]) && !isset($unknown[$folded])) {
                    $unknown[$folded] = $name;
                }
            }
        }

        return array_values($unknown);
    }

    /**
     * @param array<string, true>               $keys     the folded keys of the file's entries
     * @param array<string, StoredOrganization> $imported by folded key
     *
     * @return list<ImportUnresolved>
     */
    private static function unresolved(ImportFile $file, array $keys, array $imported): array
    {
        $unresolved = [];
        foreach ($file->entries as $entry) {
            foreach (['mother' => $entry->mother, 'mergedInto' => $entry->mergedInto] as $field => $key) {
                if (null !== $key && !isset($keys[ColourPalette::fold($key)]) && !isset($imported[ColourPalette::fold($key)])) {
                    $unresolved[] = new ImportUnresolved($entry->key, $field, $key);
                }
            }
        }

        return $unresolved;
    }

    private static function nameAndCity(string $name, string $city): string
    {
        return ColourPalette::fold(trim($name))."\n".ColourPalette::fold(trim($city));
    }
}
