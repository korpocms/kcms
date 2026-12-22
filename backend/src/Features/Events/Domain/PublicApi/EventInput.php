<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * A new event when the ID is null, otherwise the changed event. For an
 * all-day event only the days of start and end in the instance's time
 * zone count; the end names the last day.
 */
final readonly class EventInput
{
    public function __construct(
        public ?string $id,
        public string $title,
        public string $description,
        public string $locationName,
        public string $address,
        public string $dressCode,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $allDay,
        public bool $isPublic,
        public string $obligationId,
        public bool $cancelled,
        public ?RecurrenceView $recurrence,
    ) {}
}
