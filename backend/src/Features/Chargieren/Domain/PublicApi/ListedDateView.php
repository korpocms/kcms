<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A Chargiertermin in a list, as the caller sees it, with how many take
 * part instead of who. Day and times are as in DateView.
 */
final readonly class ListedDateView
{
    public function __construct(
        public string $id,
        public string $slug,
        public string $date,
        public string $name,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $isAllDay,
        public string $location,
        public string $dressCode,
        public ?HostView $host,
        public bool $isCancelled,
        public int $participantCount,
        /** Whether the member linked to the caller's account takes part. */
        public bool $isParticipant,
    ) {}
}
