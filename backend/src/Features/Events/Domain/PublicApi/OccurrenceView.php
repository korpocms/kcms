<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * One date of an event, the event itself or one date of a series, on the
 * day in the instance's time zone, in the form YYYY-MM-DD. Start and end
 * are UTC times; for an all-day event midnight of its first and last day
 * in the instance's time zone. The Verbindlichkeit is null for a caller
 * who may not see internal events.
 */
final readonly class OccurrenceView
{
    public function __construct(
        public string $eventId,
        public string $slug,
        public string $date,
        public string $title,
        public string $description,
        public string $locationName,
        public string $address,
        public string $dressCode,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $allDay,
        public bool $isPublic,
        public bool $cancelled,
        public ?ObligationView $obligation,
    ) {}
}
