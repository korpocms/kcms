<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A Chargiertermin as the caller sees it. The day has the form YYYY-MM-DD
 * in the time zone, the times are in UTC. A timed date lasts until the
 * last second of its day; an all-day date starts and ends at midnight of
 * its day in the time zone.
 */
final readonly class DateView
{
    /**
     * @param list<MemberView> $participants by name
     */
    public function __construct(
        public string $id,
        public string $slug,
        public string $date,
        public string $name,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public string $timeZone,
        public bool $isAllDay,
        public string $location,
        public string $dressCode,
        public ?HostView $host,
        public bool $isCancelled,
        public array $participants,
        /** The member linked to the caller's account, null without one. */
        public ?string $ownMemberId,
        public bool $canManage,
    ) {}
}
