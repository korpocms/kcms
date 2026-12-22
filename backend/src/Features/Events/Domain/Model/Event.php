<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * An event, or a whole series (ADR 038). Start and end are UTC times; for
 * an all-day event they are the first and the last day at midnight UTC,
 * which stand for dates without a zone. Skipped dates are days of the
 * series in the instance's time zone, in the form YYYY-MM-DD, ascending;
 * so are cancelled dates, which a series keeps but marks as cancelled. A
 * date is never both.
 * The obligation is the ID of a Verbindlichkeit.
 */
final readonly class Event
{
    /**
     * @param list<string> $skippedDates
     * @param list<string> $cancelledDates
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
        public bool $allDay,
        public bool $isPublic,
        public string $obligationId,
        public string $slug,
        public ?\DateTimeImmutable $cancelledAt,
        public ?Recurrence $recurrence,
        public array $skippedDates,
        public array $cancelledDates,
        public int $sequence,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
    ) {}
}
