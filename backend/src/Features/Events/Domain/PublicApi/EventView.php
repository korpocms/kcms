<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * An event, or a whole series (ADR 038). Start and end are UTC times;
 * show them in the time zone, the instance's IANA zone. For an all-day
 * event they are midnight of the first and the last day in that zone.
 * Skipped dates are days in that zone, in the form YYYY-MM-DD.
 */
final readonly class EventView
{
    /**
     * @param list<string> $skippedDates
     */
    public function __construct(
        public string $id,
        public string $title,
        public string $description,
        public string $locationName,
        public string $address,
        public string $dressCode,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public string $timeZone,
        public bool $allDay,
        public bool $isPublic,
        public ObligationView $obligation,
        public bool $cancelled,
        public string $slug,
        public ?RecurrenceView $recurrence,
        public array $skippedDates,
        public int $sequence,
    ) {}
}
