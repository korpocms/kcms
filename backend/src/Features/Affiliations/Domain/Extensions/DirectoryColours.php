<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

/**
 * An organization's colours: two to four stripes from top to bottom, the
 * Grund, and the Perkussion at the top and the bottom.
 */
final readonly class DirectoryColours
{
    /**
     * @param list<DirectoryColour> $stripes
     */
    public function __construct(
        public array $stripes,
        public ?DirectoryColour $ground,
        public ?DirectoryColour $percussionTop,
        public ?DirectoryColour $percussionBottom,
    ) {}
}
