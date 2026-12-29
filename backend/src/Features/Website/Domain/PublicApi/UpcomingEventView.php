<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * One date of an event, for the events block. For an all-day event, start
 * and end are midnight of its first and last day in the instance's time
 * zone. The location name and the address may be empty.
 */
final readonly class UpcomingEventView
{
    public function __construct(
        public string $title,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $isAllDay,
        public string $locationName,
        public string $address,
        public bool $isCancelled,
    ) {}
}
