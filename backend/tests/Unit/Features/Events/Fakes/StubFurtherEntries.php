<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Fakes;

use Kcms\Features\Events\Domain\Extensions\FurtherEntries;
use Kcms\Features\Events\Domain\Extensions\FurtherEntriesFailure;
use Kcms\Features\Events\Domain\Extensions\FurtherEntry;

/**
 * Dates of another feature as a test sets them.
 */
final class StubFurtherEntries implements FurtherEntries
{
    /** How often the entries were asked for. */
    public int $asked = 0;

    /**
     * @param FurtherEntriesFailure|list<FurtherEntry> $entries
     */
    public function __construct(public array|FurtherEntriesFailure $entries = []) {}

    #[\NoDiscard]
    public function entries(): array|FurtherEntriesFailure
    {
        ++$this->asked;

        return $this->entries;
    }

    /**
     * An entry with the times in UTC and everything else plain.
     */
    public static function entry(
        string $startsAt = '2027-05-15 17:00:00',
        string $endsAt = '2027-05-15 21:59:59',
        bool $allDay = false,
        bool $isCancelled = false,
        string $id = 'other-1',
        string $title = '125. Stiftungsfest',
    ): FurtherEntry {
        $utc = new \DateTimeZone('UTC');
        $changed = new \DateTimeImmutable('2026-12-01 10:00:00', $utc);

        return new FurtherEntry($id, $title, new \DateTimeImmutable($startsAt, $utc), new \DateTimeImmutable($endsAt, $utc), $allDay, 'Festsaal', 'Vollwichs', $isCancelled, 2, $changed, $changed);
    }
}
