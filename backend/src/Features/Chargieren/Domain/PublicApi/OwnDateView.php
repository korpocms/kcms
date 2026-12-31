<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * A Chargiertermin the caller takes part in. The day and the times are
 * those of DateView. The sequence and the times of creation and change are
 * for calendar apps (ADR 038).
 */
final readonly class OwnDateView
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
        public int $sequence,
        public \DateTimeImmutable $createdAt,
        public \DateTimeImmutable $updatedAt,
    ) {}
}
