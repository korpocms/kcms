<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * One date in the events block, with its texts ready to show.
 */
final readonly class EventsBlockEntry
{
    /**
     * @param string      $when     such as "Sa, 16.01.2027, 20 Uhr c.t. bis 23 Uhr"
     * @param string      $startsAt the start for machines, as the datetime of a time element takes it
     * @param null|string $place    null if none is known
     */
    public function __construct(
        public string $title,
        public string $when,
        public string $startsAt,
        public ?string $place,
        public bool $isCancelled,
    ) {}
}
