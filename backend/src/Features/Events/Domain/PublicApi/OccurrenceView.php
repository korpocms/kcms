<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * One date of an event, with its start and end in UTC; for an all-day
 * event midnight of its first and last day in the event's time zone.
 */
final readonly class OccurrenceView
{
    public function __construct(
        public EventView $event,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
    ) {}
}
