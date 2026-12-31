<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Features\Organizations\Domain\Extensions\OrganizationReferences;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Features\Organizations\Domain\Model\ColourChoice;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\Organization;
use Kcms\Features\Organizations\Domain\Model\OrganizationDraft;
use Kcms\Features\Organizations\Domain\Model\OrganizationNode;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Kcms\Features\Organizations\Domain\Ports\ColourIdsFailure;
use Kcms\Features\Organizations\Domain\Ports\DeleteOrganizationFailure as StoreDeleteFailure;
use Kcms\Features\Organizations\Domain\Ports\FindOrganizationBySlugFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationNodesFailure;
use Kcms\Features\Organizations\Domain\Ports\OrganizationStore;
use Kcms\Features\Organizations\Domain\Ports\OrganizationSummariesFailure as StoreSummariesFailure;
use Kcms\Features\Organizations\Domain\Ports\SaveOrganizationFailure as StoreSaveFailure;
use Kcms\Features\Organizations\Domain\Ports\SlugTakenFailure;

/**
 * The register of organizations (PRD 015). Permissions are checked by
 * the facade.
 */
final readonly class OrganizationRegister
{
    /** The earliest founding year the register takes. */
    private const int FIRST_YEAR = 1000;

    public function __construct(
        private OrganizationStore $store,
        private Clock $clock,
        private OrganizationReferences $references,
    ) {}

    /**
     * Every organization with its colours, by name.
     *
     * @return list<OrganizationSummary>|OrganizationSummariesFailure
     */
    #[\NoDiscard]
    public function summaries(): array|OrganizationSummariesFailure
    {
        $summaries = $this->store->summaries();

        return $summaries instanceof StoreSummariesFailure ? OrganizationSummariesFailure::DatabaseFailed : $summaries;
    }

    /**
     * The organization with the slug, with its colours, history, and
     * contact details.
     */
    #[\NoDiscard]
    public function organization(string $slug): Organization|OrganizationFailure
    {
        $organization = $this->store->findBySlug($slug);
        if ($organization instanceof FindOrganizationBySlugFailure) {
            return match ($organization) {
                FindOrganizationBySlugFailure::NotFound => OrganizationFailure::UnknownOrganization,
                FindOrganizationBySlugFailure::DatabaseFailed => OrganizationFailure::DatabaseFailed,
            };
        }

        return $organization;
    }

    /**
     * Creates an organization when the ID is null, with a new ID and a
     * slug made from its name and city, or replaces every field of the
     * organization with the ID, which keeps its slug. Texts are trimmed,
     * and an empty optional text becomes null.
     */
    #[\NoDiscard]
    public function save(?string $id, OrganizationDraft $draft): Organization|SaveOrganizationFailure
    {
        $nodes = $this->store->nodes();
        if ($nodes instanceof OrganizationNodesFailure) {
            return SaveOrganizationFailure::DatabaseFailed;
        }
        $existing = null;
        if (null !== $id) {
            $existing = $nodes[$id] ?? null;
            if (null === $existing) {
                return SaveOrganizationFailure::UnknownOrganization;
            }
        }
        $name = trim($draft->name);
        if ('' === $name) {
            return SaveOrganizationFailure::NameMissing;
        }
        $city = trim($draft->city);
        if ('' === $city) {
            return SaveOrganizationFailure::CityMissing;
        }
        if (null !== $draft->founded && !self::isValidFoundingDate($draft->founded, (int) $this->clock->now()->format('Y'))) {
            return SaveOrganizationFailure::InvalidFoundingDate;
        }
        $colours = $this->coloursProblem($draft->colours);
        if (null !== $colours) {
            return $colours;
        }
        $references = self::referencesProblem($id, $draft, $nodes);
        if (null !== $references) {
            return $references;
        }
        $newId = $existing->id ?? Uuid::generate();
        if ($newId instanceof GenerateUuidFailure) {
            return SaveOrganizationFailure::RandomnessFailed;
        }
        $slug = $existing->slug ?? $this->freeSlug(Slug::of($name, $city));
        if ($slug instanceof SlugTakenFailure) {
            return SaveOrganizationFailure::DatabaseFailed;
        }
        $contact = $draft->contact;
        $saved = $this->store->save($newId, $slug, new OrganizationDraft(
            $name,
            self::text($draft->abbreviation),
            self::text($draft->type),
            self::text($draft->umbrella),
            self::text($draft->umbrellaNumber),
            $city,
            new ContactDetails(
                self::text($contact->addressExtra),
                self::text($contact->street),
                self::text($contact->postalCode),
                self::text($contact->locality),
                self::text($contact->phone),
                self::text($contact->email),
            ),
            self::text($draft->website),
            $draft->founded,
            self::text($draft->motto),
            self::lyrics($draft->colourVerse),
            self::lyrics($draft->anthem),
            self::lyrics($draft->foxVerse),
            $draft->status,
            $draft->motherId,
            $draft->mergedIntoId,
            $draft->colours,
        ));
        if ($saved instanceof StoreSaveFailure) {
            return SaveOrganizationFailure::DatabaseFailed;
        }
        $organization = $this->store->findBySlug($slug);

        // Just saved, so a missing one is as much a database failure as a failed read.
        return $organization instanceof FindOrganizationBySlugFailure ? SaveOrganizationFailure::DatabaseFailed : $organization;
    }

    /**
     * Deletes the organization unless another refers to it as its mother
     * or as the organization it merged into, which the database refuses
     * too, or a record of another feature refers to it. When that cannot
     * be told, the organization stays.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteOrganizationFailure
    {
        $nodes = $this->store->nodes();
        if ($nodes instanceof OrganizationNodesFailure) {
            return DeleteOrganizationFailure::DatabaseFailed;
        }
        if (!isset($nodes[$id])) {
            return DeleteOrganizationFailure::UnknownOrganization;
        }
        foreach ($nodes as $node) {
            if ($id === $node->motherId || $id === $node->mergedIntoId) {
                return DeleteOrganizationFailure::StillReferenced;
            }
        }
        $isReferenced = $this->references->refersTo($id);
        if ($isReferenced instanceof RefersToFailure) {
            return DeleteOrganizationFailure::ReferencesUnavailable;
        }
        if ($isReferenced) {
            return DeleteOrganizationFailure::StillReferenced;
        }

        return $this->store->delete($id) instanceof StoreDeleteFailure ? DeleteOrganizationFailure::DatabaseFailed : null;
    }

    /**
     * Whether the register takes the founding date: only the year is
     * required, between 1000 and the current year; a day needs its month,
     * and the date must exist.
     */
    public static function isValidFoundingDate(FoundingDate $founded, int $currentYear): bool
    {
        if ($founded->year < self::FIRST_YEAR || $founded->year > $currentYear) {
            return false;
        }
        if (null === $founded->month) {
            return null === $founded->day;
        }
        if ($founded->month < 1 || $founded->month > 12) {
            return false;
        }

        return null === $founded->day || checkdate($founded->month, $founded->day, $founded->year);
    }

    /**
     * Whether colours of the number of stripes and with the Perkussion at
     * the top and the bottom can be drawn: two to four stripes, and the
     * Perkussion at both ends or at neither.
     */
    public static function isValidColourShape(int $stripes, bool $percussionTop, bool $percussionBottom): bool
    {
        return $stripes >= 2 && $stripes <= 4 && $percussionTop === $percussionBottom;
    }

    /**
     * The text trimmed, or null for a text without content, as the
     * register saves an optional text.
     */
    public static function text(?string $text): ?string
    {
        $trimmed = null === $text ? '' : trim($text);

        return '' === $trimmed ? null : $trimmed;
    }

    /**
     * The lyrics as the register saves them: they keep the breaks between
     * their lines, only the blank lines around them go, and null for
     * lyrics without content.
     */
    public static function lyrics(?string $text): ?string
    {
        $trimmed = null === $text ? '' : trim(str_replace("\r\n", "\n", $text));

        return '' === $trimmed ? null : $trimmed;
    }

    /**
     * Null if there are no colours, or two to four stripes, the
     * Perkussion is set at both ends or at neither, and the palette knows
     * every colour.
     */
    #[\NoDiscard]
    private function coloursProblem(?ColourChoice $colours): ?SaveOrganizationFailure
    {
        if (null === $colours) {
            return null;
        }
        if (!self::isValidColourShape(count($colours->stripeIds), null !== $colours->percussionTopId, null !== $colours->percussionBottomId)) {
            return SaveOrganizationFailure::InvalidColours;
        }
        $known = $this->store->colourIds();
        if ($known instanceof ColourIdsFailure) {
            return SaveOrganizationFailure::DatabaseFailed;
        }
        $used = array_filter([...$colours->stripeIds, $colours->groundId, $colours->percussionTopId, $colours->percussionBottomId], is_string(...));

        return [] === array_diff($used, $known) ? null : SaveOrganizationFailure::UnknownColour;
    }

    /**
     * Null if the mother and the organization merged into exist, the
     * mother's chain does not lead back to the organization, and it only
     * merged into another with the status merged.
     *
     * @param array<string, OrganizationNode> $nodes
     */
    #[\NoDiscard]
    private static function referencesProblem(?string $id, OrganizationDraft $draft, array $nodes): ?SaveOrganizationFailure
    {
        $mergedInto = $draft->mergedIntoId;
        if (null !== $mergedInto && (OrganizationStatus::Merged !== $draft->status || $id === $mergedInto)) {
            return SaveOrganizationFailure::InvalidMergedInto;
        }
        if (null !== $mergedInto && !isset($nodes[$mergedInto])) {
            return SaveOrganizationFailure::UnknownOrganization;
        }
        $mother = $draft->motherId;
        if (null !== $mother && $id !== $mother && !isset($nodes[$mother])) {
            return SaveOrganizationFailure::UnknownOrganization;
        }
        // The visited set ends the walk on a cycle stored before, which
        // does not involve this organization.
        $visited = [];
        while (null !== $mother && !isset($visited[$mother])) {
            if ($id === $mother) {
                return SaveOrganizationFailure::MotherCycle;
            }
            $visited[$mother] = true;
            $mother = ($nodes[$mother] ?? null)?->motherId;
        }

        return null;
    }

    #[\NoDiscard]
    private function freeSlug(string $slug): SlugTakenFailure|string
    {
        $candidate = $slug;
        for ($number = 2; true; ++$number) {
            $taken = $this->store->slugTaken($candidate);
            if ($taken instanceof SlugTakenFailure || !$taken) {
                return $taken instanceof SlugTakenFailure ? $taken : $candidate;
            }
            $candidate = Slug::numbered($slug, $number);
        }
    }
}
