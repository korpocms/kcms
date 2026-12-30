<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization's colours (PRD 015): two to four stripes from top to
 * bottom, the Grund, and the Perkussion at the top and the bottom.
 */
final readonly class Colours
{
    /**
     * @param list<ColourRef> $stripes
     */
    public function __construct(
        public array $stripes,
        public ?ColourRef $ground,
        public ?ColourRef $percussionTop,
        public ?ColourRef $percussionBottom,
    ) {}
}
