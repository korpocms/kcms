<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * The semesters, newest first, the one that includes today, if any, and
 * the instance's IANA time zone that decides what today is.
 */
final readonly class SemesterChoices
{
    /**
     * @param list<SemesterChoice> $semesters
     */
    public function __construct(
        public array $semesters,
        public ?string $currentId,
        public string $timeZone,
    ) {}
}
