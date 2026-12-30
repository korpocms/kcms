<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Features\Organizations\Domain\Model\ColourDraft;
use Kcms\Features\Organizations\Domain\Model\PaletteColour;
use Kcms\Features\Organizations\Domain\Ports\ColoursFailure as StoreColoursFailure;
use Kcms\Features\Organizations\Domain\Ports\DeleteColourFailure as StoreDeleteFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\SaveColourFailure as StoreSaveFailure;

/**
 * The palette the organizations' colours come from (PRD 015). Every name
 * and alias means one colour only, compared without regard to case.
 * Permissions are checked by the facade.
 */
final readonly class ColourPalette
{
    public function __construct(private OrganizationStore $store) {}

    /**
     * Every colour with its aliases and how many organizations use it,
     * by name.
     *
     * @return ColoursFailure|list<PaletteColour>
     */
    #[\NoDiscard]
    public function colours(): array|ColoursFailure
    {
        $colours = $this->store->colours();

        return $colours instanceof StoreColoursFailure ? ColoursFailure::DatabaseFailed : $colours;
    }

    /**
     * Creates a colour when the ID is null, or replaces every field and
     * the aliases of the colour with the ID. Texts are trimmed; empty
     * aliases and repeated ones go, and an empty drawing colour is none.
     * The drawing colour is saved in capitals.
     */
    #[\NoDiscard]
    public function save(?string $id, ColourDraft $draft): PaletteColour|SaveColourFailure
    {
        $colours = $this->store->colours();
        if ($colours instanceof StoreColoursFailure) {
            return SaveColourFailure::DatabaseFailed;
        }
        if (null !== $id && [] === array_filter($colours, static fn (PaletteColour $colour): bool => $colour->id === $id)) {
            return SaveColourFailure::UnknownColour;
        }
        $name = trim($draft->name);
        if ('' === $name) {
            return SaveColourFailure::NameMissing;
        }
        $adjective = trim($draft->adjective);
        if ('' === $adjective) {
            return SaveColourFailure::AdjectiveMissing;
        }
        $drawing = trim($draft->drawing ?? '');
        if ('' !== $drawing && 1 !== preg_match('/^#[0-9a-f]{6}$/i', $drawing)) {
            return SaveColourFailure::InvalidDrawing;
        }
        $aliases = self::aliases($draft->aliases);
        $taken = [];
        foreach ($colours as $colour) {
            if ($colour->id === $id) {
                continue;
            }
            foreach ([$colour->name, ...$colour->aliases] as $spelling) {
                $taken[self::fold($spelling)] = true;
            }
        }
        if (isset($taken[self::fold($name)])) {
            return SaveColourFailure::NameTaken;
        }
        foreach ($aliases as $alias) {
            if (isset($taken[self::fold($alias)]) || self::fold($alias) === self::fold($name)) {
                return SaveColourFailure::AliasTaken;
            }
        }
        $newId = $id ?? Uuid::generate();
        if ($newId instanceof GenerateUuidFailure) {
            return SaveColourFailure::RandomnessFailed;
        }
        $saved = $this->store->saveColour($newId, new ColourDraft($name, $aliases, $adjective, $draft->invariable, '' === $drawing ? null : strtoupper($drawing)));
        if ($saved instanceof StoreSaveFailure) {
            return SaveColourFailure::DatabaseFailed;
        }
        $reread = $this->store->colours();
        if ($reread instanceof StoreColoursFailure) {
            return SaveColourFailure::DatabaseFailed;
        }
        foreach ($reread as $colour) {
            if ($colour->id === $newId) {
                return $colour;
            }
        }

        // Just saved, so a missing one is as much a database failure as a failed read.
        return SaveColourFailure::DatabaseFailed;
    }

    /**
     * Deletes the colour unless an organization uses it. The database
     * refuses such a deletion too.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteColourFailure
    {
        $colours = $this->store->colours();
        if ($colours instanceof StoreColoursFailure) {
            return DeleteColourFailure::DatabaseFailed;
        }
        foreach ($colours as $colour) {
            if ($colour->id !== $id) {
                continue;
            }
            if ($colour->usage > 0) {
                return DeleteColourFailure::InUse;
            }

            return $this->store->deleteColour($id) instanceof StoreDeleteFailure ? DeleteColourFailure::DatabaseFailed : null;
        }

        return DeleteColourFailure::UnknownColour;
    }

    /**
     * The spelling as the database compares names: without case, ß as ss.
     */
    public static function fold(string $spelling): string
    {
        return str_replace('ß', 'ss', mb_strtolower($spelling));
    }

    /**
     * The aliases trimmed, without empty ones and without repetitions,
     * which differ only in case.
     *
     * @param list<string> $aliases
     *
     * @return list<string>
     */
    private static function aliases(array $aliases): array
    {
        $kept = [];
        foreach ($aliases as $alias) {
            $trimmed = trim($alias);
            if ('' !== $trimmed && !isset($kept[self::fold($trimmed)])) {
                $kept[self::fold($trimmed)] = $trimmed;
            }
        }

        return array_values($kept);
    }
}
