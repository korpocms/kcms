<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Fakes;

use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\Recurrence;

final class EventFixtures
{
    /**
     * An event with the times in UTC and everything else plain.
     *
     * @param list<string> $skippedDates
     * @param list<string> $cancelledDates
     */
    public static function event(
        string $startsAt = '2027-01-16 19:15:00',
        string $endsAt = '2027-01-16 23:00:00',
        bool $allDay = false,
        ?Recurrence $recurrence = null,
        array $skippedDates = [],
        ?string $cancelledAt = null,
        string $locationName = 'Kneipsaal',
        string $address = '',
        string $dressCode = '',
        bool $isPublic = true,
        string $id = 'e-1',
        array $cancelledDates = [],
        string $title = 'Weihnachtskneipe',
        string $description = 'Mit Gästen.',
    ): Event {
        $utc = new \DateTimeZone('UTC');
        $changed = new \DateTimeImmutable('2026-12-01 10:00:00', $utc);

        return new Event(
            $id,
            $title,
            $description,
            $locationName,
            $address,
            $dressCode,
            new \DateTimeImmutable($startsAt, $utc),
            new \DateTimeImmutable($endsAt, $utc),
            $allDay,
            $isPublic,
            'o-1',
            '2027-01-16-weihnachtskneipe',
            null === $cancelledAt ? null : new \DateTimeImmutable($cancelledAt, $utc),
            $recurrence,
            $skippedDates,
            $cancelledDates,
            3,
            $changed,
            $changed,
        );
    }
}
