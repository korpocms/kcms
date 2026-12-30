<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization with everything its page shows (PRD 015): what the
 * register lists, its founding date, website, Wahlspruch, and lyrics, its
 * history, and its contact details. Texts are null where none is stored;
 * daughters and mergedFrom are ordered by name.
 */
final readonly class Organization
{
    /**
     * @param list<OrganizationLink> $daughters  the organizations whose mother it is
     * @param list<OrganizationLink> $mergedFrom the organizations that merged into it
     */
    public function __construct(
        public OrganizationSummary $summary,
        public ?FoundingDate $founded,
        public ?string $website,
        public ?string $motto,
        public ?string $colourVerse,
        public ?string $anthem,
        public ?string $foxVerse,
        public ?OrganizationLink $mother,
        public ?OrganizationLink $mergedInto,
        public array $daughters,
        public array $mergedFrom,
        public ContactDetails $contact,
    ) {}
}
