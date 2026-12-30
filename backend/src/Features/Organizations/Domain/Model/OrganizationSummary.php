<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization as the register lists it: without its contact
 * details, history, and texts. colours is null for one without colours.
 */
final readonly class OrganizationSummary
{
    public function __construct(
        public string $id,
        public string $slug,
        public string $name,
        public ?string $abbreviation,
        public ?string $type,
        public string $city,
        public ?string $umbrella,
        public ?string $umbrellaNumber,
        public OrganizationStatus $status,
        public ?Colours $colours,
    ) {}
}
