<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An organization's colours: two to four stripes from top to bottom, the
 * Grund, and the Perkussion at the top and the bottom.
 */
final readonly class ColoursView
{
    /**
     * @param list<ColourView> $stripes
     */
    public function __construct(
        public array $stripes,
        public ?ColourView $ground,
        public ?ColourView $percussionTop,
        public ?ColourView $percussionBottom,
    ) {}
}
