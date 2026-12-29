<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Presentation;

use Kcms\Features\Website\Domain\PublicApi\UpcomingEventView;
use Kcms\Features\Website\Presentation\Html\ViewModels\EventTime;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The time display of PRD 007.
 *
 * @internal
 *
 * @coversNothing
 */
final class EventTimeTest extends TestCase
{
    #[DataProvider('cases')]
    public function testTimesReadAsAVerbindungWritesThem(string $startsAt, string $endsAt, bool $isAllDay, string $when, string $machineReadable): void
    {
        $event = new UpcomingEventView('Kneipe', new \DateTimeImmutable($startsAt), new \DateTimeImmutable($endsAt), $isAllDay, '', '', false);

        self::assertSame($when, EventTime::when($event));
        self::assertSame($machineReadable, EventTime::machineReadable($event));
    }

    /**
     * The first six are the cases of the app's event-time.stories.tsx, so
     * that both show the same (ADR 038): change them together.
     *
     * @return iterable<array{string, string, bool, string, string}>
     */
    public static function cases(): iterable
    {
        yield ['2027-01-16T19:00:00Z', '2027-01-16T22:00:00Z', false, 'Sa, 16.01.2027, 20 Uhr s.t. bis 23 Uhr', '2027-01-16T20:00+01:00'];

        yield ['2027-01-16T19:15:00Z', '2027-01-17T01:00:00Z', false, 'Sa, 16.01.2027, 20 Uhr c.t. bis So, 17.01.2027, 2 Uhr', '2027-01-16T20:15+01:00'];

        yield ['2027-06-10T17:30:00Z', '2027-06-10T21:15:00Z', false, 'Do, 10.06.2027, 19:30 Uhr bis 23:15 Uhr', '2027-06-10T19:30+02:00'];

        yield ['2027-06-10T18:45:00Z', '2027-06-10T20:00:00Z', false, 'Do, 10.06.2027, 20:45 Uhr bis 22 Uhr', '2027-06-10T20:45+02:00'];

        yield ['2027-01-15T23:00:00Z', '2027-01-15T23:00:00Z', true, 'Sa, 16.01.2027, ganztägig', '2027-01-16'];

        yield ['2027-05-14T22:00:00Z', '2027-05-16T22:00:00Z', true, 'Sa, 15.05.2027 bis Mo, 17.05.2027, ganztägig', '2027-05-15'];

        yield ['2027-01-16T19:15:00Z', '2027-01-16T22:59:59Z', false, 'Sa, 16.01.2027, 20 Uhr c.t. bis Tagesende', '2027-01-16T20:15+01:00'];
    }
}
