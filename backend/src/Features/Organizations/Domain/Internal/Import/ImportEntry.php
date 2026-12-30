<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Internal\Import;

use Kcms\Features\Organizations\Domain\Model\FoundingDate;
use Kcms\Features\Organizations\Domain\Model\OrganizationStatus;

/**
 * An organization as an entry of a file to import brings it (PRD 015).
 * Texts are trimmed as the register saves them; a field the file leaves
 * out or empty is null. mother and mergedInto are keys of other entries.
 */
final readonly class ImportEntry
{
    public function __construct(
        public string $key,
        public string $name,
        public string $city,
        public ?string $abbreviation,
        public ?string $type,
        public ?string $umbrella,
        public ?string $umbrellaNumber,
        public ?string $addressExtra,
        public ?string $street,
        public ?string $postalCode,
        public ?string $locality,
        public ?string $phone,
        public ?string $email,
        public ?string $website,
        public ?FoundingDate $founded,
        public ?string $motto,
        public ?string $colourVerse,
        public ?string $anthem,
        public ?string $foxVerse,
        public ?OrganizationStatus $status,
        public ?string $mother,
        public ?string $mergedInto,
        public ?ImportColours $colours,
    ) {}

    /**
     * The type and the name, such as KStV Askania-Burgundia, or the name
     * alone without a type.
     */
    public function title(): string
    {
        return null === $this->type ? $this->name : $this->type.' '.$this->name;
    }
}
