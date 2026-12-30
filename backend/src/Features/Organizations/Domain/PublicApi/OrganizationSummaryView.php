<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An organization as the register lists it, without its contact details.
 * status is active, suspended, dissolved, or merged; colours is null for
 * one without colours.
 */
final readonly class OrganizationSummaryView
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
        public string $status,
        public ?ColoursView $colours,
    ) {}
}
