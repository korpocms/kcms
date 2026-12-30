<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * Every field of an organization as a caller saves it (PRD 015). Texts
 * are trimmed, and an empty optional text is saved as none. status is
 * one of active, suspended, dissolved, and merged; mergedIntoId is set
 * only with merged. colours is null without colours.
 */
final readonly class OrganizationInput
{
    public function __construct(
        public string $name,
        public ?string $abbreviation,
        public ?string $type,
        public ?string $umbrella,
        public ?string $umbrellaNumber,
        public string $city,
        public ContactDetailsView $contact,
        public ?string $website,
        public ?FoundingDateView $founded,
        public ?string $motto,
        public ?string $colourVerse,
        public ?string $anthem,
        public ?string $foxVerse,
        public string $status,
        public ?string $motherId,
        public ?string $mergedIntoId,
        public ?OrganizationColoursInput $colours,
    ) {}
}
