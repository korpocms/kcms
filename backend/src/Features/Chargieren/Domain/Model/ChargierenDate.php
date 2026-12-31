<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Model;

/**
 * A Chargiertermin (PRD 016). The start is a UTC time; for an all-day
 * date it is the day at midnight UTC, which stands for a date without a
 * zone, as for events (ADR 038). It has no end: it lasts until the end of
 * its day. The host is the ID of an organization of the register, null
 * without one.
 */
final readonly class ChargierenDate
{
    public function __construct(
        public string $id,
        public string $slug,
        public string $name,
        public \DateTimeImmutable $startsAt,
        public bool $isAllDay,
        public string $location,
        public string $dressCode,
        public ?string $hostId,
        public ?\DateTimeImmutable $cancelledAt,
        public int $sequence,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
    ) {}
}
