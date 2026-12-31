<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * An organization of the register by the name members know it by, with
 * type and city, such as "KStV Rheno-Palatia Köln". colours is null for
 * one without colours.
 */
final readonly class OrganizationView
{
    public function __construct(
        public string $id,
        public string $name,
        public ?ColoursView $colours,
    ) {}
}
