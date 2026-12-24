<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * An event in brief, for features that attach data to events: its first
 * day in the instance's time zone, in the form YYYY-MM-DD, and its
 * start as a UTC time.
 */
final readonly class EventSummary
{
    public function __construct(
        public string $id,
        public string $title,
        public string $firstDay,
        public \DateTimeImmutable $startsAt,
        public bool $allDay,
        public bool $isPublic,
    ) {}
}
