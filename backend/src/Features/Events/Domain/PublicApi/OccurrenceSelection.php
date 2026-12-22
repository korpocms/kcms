<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The dates of the events a caller sees, by start, with the instance's
 * IANA time zone and whether the caller sees internal events.
 */
final readonly class OccurrenceSelection
{
    /**
     * @param list<OccurrenceView> $occurrences
     */
    public function __construct(
        public array $occurrences,
        public string $timeZone,
        public bool $canSeeInternal,
    ) {}
}
