<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A new Chargiertermin when the ID is null, otherwise the changed one.
 * For an all-day date only the day of the start in the instance's time
 * zone counts. The host is the ID of one of the choices.
 */
final readonly class DateInput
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
