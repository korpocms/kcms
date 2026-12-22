<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * What an editor submits for a new or changed event. Start and end are
 * the submitted times; for an all-day event only their days in the
 * instance's time zone count.
 */
final readonly class EventDraft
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
        public ?Recurrence $recurrence,
    ) {}
}
