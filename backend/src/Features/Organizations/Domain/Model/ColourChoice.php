<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization's colours as they are saved (PRD 015): the IDs of the
 * palette's colours for the stripes from top to bottom, the Grund, and
 * the Perkussion at the top and the bottom, each null without one.
 */
final readonly class ColourChoice
{
    /**
     * @param list<string> $stripeIds
     */
    public function __construct(
        public array $stripeIds,
        public ?string $groundId,
        public ?string $percussionTopId,
        public ?string $percussionBottomId,
    ) {}
}
