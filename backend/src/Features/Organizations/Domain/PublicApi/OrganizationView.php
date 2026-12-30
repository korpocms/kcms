<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An organization as its page shows it: what the register lists, its
 * founding date, texts, and history, and its contact details, null for a
 * caller who may not see them. Texts are null where none is stored;
 * daughters and mergedFrom are ordered by name.
 */
final readonly class OrganizationView
{
    /**
     * @param list<OrganizationLinkView> $daughters  the organizations whose mother it is
     * @param list<OrganizationLinkView> $mergedFrom the organizations that merged into it
     */
    public function __construct(
        public OrganizationSummaryView $summary,
        public ?FoundingDateView $founded,
        public ?string $website,
        public ?string $motto,
        public ?string $colourVerse,
        public ?string $anthem,
        public ?string $foxVerse,
        public ?OrganizationLinkView $mother,
        public ?OrganizationLinkView $mergedInto,
        public array $daughters,
        public array $mergedFrom,
        public ?ContactDetailsView $contact,
    ) {}
}
