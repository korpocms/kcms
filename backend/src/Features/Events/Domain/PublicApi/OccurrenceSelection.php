<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The dates of the events a caller sees, by start, with the instance's
 * IANA time zone, whether the caller sees internal events, and the
 * semesters that overlap the requested days.
 */
final readonly class OccurrenceSelection
{
    /**
     * @param list<OccurrenceView>     $occurrences
     * @param list<OccurrenceSemester> $semesters   by start
     */
    public function __construct(
        public array $occurrences,
        public string $timeZone,
        public bool $canSeeInternal,
        public array $semesters,
    ) {}
}
