<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * A date of another feature for the personal feed and the calendar on
 * devices. The times are in UTC; an all-day entry starts at midnight of
 * its first day and ends at midnight of its last day in the instance's
 * time zone.
 */
final readonly class FurtherEntry
{
    /**
     * @param string $id       the UID in calendar apps, which never changes. No event and no entry of another feature has it: IDs of
     *                         events are bare UUIDs, so it starts with the name of its feature
     * @param int    $sequence incremented with every change of the date
     */
    public function __construct(
        public string $id,
        public string $title,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $allDay,
        public string $location,
        public string $dressCode,
        public bool $isCancelled,
        public int $sequence,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
    ) {}
}
