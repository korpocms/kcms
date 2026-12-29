<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * What happened when, one below the other in the order of the author.
 */
final readonly class TimelineBlockState
{
    /**
     * @param list<TimelineEntryState> $entries
     */
    public function __construct(
        public ?string $title,
        public array $entries,
    ) {}
}
