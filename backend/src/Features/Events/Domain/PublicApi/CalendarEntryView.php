<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * An event, or a date of another feature, for the calendar on the devices
 * of a user (ADR 046).
 */
final readonly class CalendarEntryView
{
    /**
     * @param string             $ics    the event as an iCalendar object of its own; it changes exactly when the event does
     * @param \DateTimeImmutable $endsAt the first moment after the event; an all-day event ends at the midnight after its last day
     */
    public function __construct(
        public string $id,
        public string $ics,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
    ) {}
}
