<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * One date of an event on the day in the instance's time zone, in the
 * form YYYY-MM-DD, with its start and end in UTC. It is cancelled by
 * itself or with its whole series.
 */
final readonly class DateView
{
    public function __construct(
        public string $date,
        public \DateTimeImmutable $startsAt,
        public \DateTimeImmutable $endsAt,
        public bool $cancelled,
    ) {}
}
