<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * Events by start, with the instance's IANA time zone in which they are
 * shown and edited.
 */
final readonly class EventSelection
{
    /**
     * @param list<EventView> $events
     */
    public function __construct(
        public array $events,
        public string $timeZone,
    ) {}
}
