<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\PublicApi;

/**
 * The Chargiertermine of a range of days by start, with the instance's
 * IANA time zone and whether the caller may manage Chargiertermine.
 */
final readonly class DateSelection
{
    /**
     * @param list<ListedDateView> $dates
     * @param null|string          $firstDay the day of the first of all Chargiertermine, YYYY-MM-DD
     * @param null|string          $lastDay  the day of the last of all Chargiertermine, YYYY-MM-DD
     */
    public function __construct(
        public array $dates,
        public string $timeZone,
        public ?string $firstDay,
        public ?string $lastDay,
        public bool $canManage,
    ) {}
}
