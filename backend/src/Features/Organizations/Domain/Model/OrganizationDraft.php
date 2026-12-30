<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * Every field of an organization as it is saved (PRD 015), without its
 * ID and slug. Optional texts are null where none is given; colours is
 * null without colours.
 */
final readonly class OrganizationDraft
{
    public function __construct(
        public string $name,
        public ?string $abbreviation,
        public ?string $type,
        public ?string $umbrella,
        public ?string $umbrellaNumber,
        public string $city,
        public ContactDetails $contact,
        public ?string $website,
        public ?FoundingDate $founded,
        public ?string $motto,
        public ?string $colourVerse,
        public ?string $anthem,
        public ?string $foxVerse,
        public OrganizationStatus $status,
        public ?string $motherId,
        public ?string $mergedIntoId,
        public ?ColourChoice $colours,
    ) {}
}
