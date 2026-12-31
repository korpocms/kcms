<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Model;

/**
 * What an editor submits for a new or changed Chargiertermin. For an
 * all-day date only the day of the start in the instance's time zone
 * counts.
 */
final readonly class DateDraft
{
    public function __construct(
        public ?string $id,
        public string $name,
        public \DateTimeImmutable $startsAt,
        public bool $isAllDay,
        public string $location,
        public string $dressCode,
        public ?string $hostId,
        public bool $isCancelled,
    ) {}
}
