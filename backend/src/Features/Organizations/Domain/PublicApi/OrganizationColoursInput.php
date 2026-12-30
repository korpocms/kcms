<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * An organization's colours as a caller saves them: the IDs of the
 * palette's colours for two to four stripes from top to bottom, the
 * Grund, and the Perkussion, which is set at both ends or at neither.
 */
final readonly class OrganizationColoursInput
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
