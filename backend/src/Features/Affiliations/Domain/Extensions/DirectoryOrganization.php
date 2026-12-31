<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

/**
 * An organization of the register by the name members know it by, with
 * type and city, such as "KStV Rheno-Palatia Köln". colours is null for
 * one without colours.
 */
final readonly class DirectoryOrganization
{
    public function __construct(
        public string $id,
        public string $name,
        public ?DirectoryColours $colours,
    ) {}
}
