<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The dates of the events a caller sees, by start, with the instance's
 * IANA time zone, whether the caller sees internal events and may manage
 * events, and the semesters that overlap the requested days.
 */
final readonly class OccurrenceSelection
{
    /**
     * @param list<OccurrenceView>     $occurrences
     * @param list<OccurrenceSemester> $semesters   by start
     * @param null|string              $firstDay    the first day of all events the caller sees, YYYY-MM-DD
     * @param null|string              $lastDay     the last day of all events the caller sees, YYYY-MM-DD
     */
    public function __construct(
        public array $occurrences,
        public string $timeZone,
        public bool $canSeeInternal,
        public bool $canManage,
        public array $semesters,
        public ?string $firstDay,
        public ?string $lastDay,
    ) {}
}
