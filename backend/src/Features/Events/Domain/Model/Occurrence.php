<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * One date of an event: the event itself, or one repetition of a series,
 * with the start and end of that date in UTC.
 */
final readonly class Occurrence
{
    public function __construct(
        public Event $event,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
    ) {}
}
