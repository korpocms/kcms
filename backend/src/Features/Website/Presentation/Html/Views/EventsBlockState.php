<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The events block: an optional heading and text, and the next dates.
 */
final readonly class EventsBlockState
{
    /**
     * @param list<EventsBlockEntry> $entries by start; empty if nothing is planned
     */
    public function __construct(
        public ?string $title,
        public ?Html $text,
        public array $entries,
    ) {}
}
