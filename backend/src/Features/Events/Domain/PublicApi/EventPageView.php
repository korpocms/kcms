<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The page of an event or a whole series, with up to five dates from
 * today on. Times are UTC; show them in the time zone. The Verbindlichkeit
 * is null for a caller who may not see internal events.
 */
final readonly class EventPageView
{
    /**
     * @param list<string>   $skippedDates
     * @param list<string>   $cancelledDates
     * @param list<DateView> $nextOccurrences
     */
    public function __construct(
        public string $eventId,
        public string $slug,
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
        public bool $cancelled,
        public ?ObligationView $obligation,
        public ?RecurrenceView $recurrence,
        public array $skippedDates,
        public array $cancelledDates,
        public array $nextOccurrences,
    ) {}
}
