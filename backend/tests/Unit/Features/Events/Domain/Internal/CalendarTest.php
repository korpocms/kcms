<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Internal\Calendar;
use Kcms\Features\Events\Domain\Model\Frequency;
use Kcms\Features\Events\Domain\Model\Occurrence;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Kcms\Tests\Unit\Features\Events\Fakes\EventFixtures;
use PHPUnit\Framework\TestCase;

/**
 * The iCalendar side of events (ADR 038): the feed, and the dates of a
 * series in the instance time zone Europe/Berlin.
 *
 * @internal
 *
 * @coversNothing
 */
final class CalendarTest extends TestCase
{
    public function testAWeeklyEventKeepsItsLocalTimeAcrossDaylightSaving(): void
    {
        // 20:00 in Berlin: 19:00 UTC in winter, 18:00 UTC in summer; the
        // clocks change on 2027-03-28.
        $stammtisch = EventFixtures::event('2027-03-17 19:00:00', '2027-03-17 22:00:00', recurrence: new Recurrence(Frequency::Weekly, 1, '2027-04-07'));

        self::assertSame(
            ['2027-03-17 19:00', '2027-03-24 19:00', '2027-03-31 18:00', '2027-04-07 18:00'],
            self::starts(Calendar::dates($stammtisch, self::utc('2027-03-01'), self::utc('2027-05-01'))),
        );
    }

    public function testASeriesSkipsItsSkippedDatesAndEndsOnItsLastDay(): void
    {
        $stammtisch = EventFixtures::event('2027-03-17 19:00:00', '2027-03-17 22:00:00', recurrence: new Recurrence(Frequency::Weekly, 1, '2027-04-07'), skippedDates: ['2027-03-31']);

        self::assertSame(
            ['2027-03-17 19:00', '2027-03-24 19:00', '2027-04-07 18:00'],
            self::starts(Calendar::dates($stammtisch, self::utc('2027-03-01'), self::utc('2027-05-01'))),
        );
    }

    public function testOnlyTheDatesInTheRangeAreExpanded(): void
    {
        $daily = EventFixtures::event('2027-01-01 08:00:00', '2027-01-01 09:00:00', recurrence: new Recurrence(Frequency::Daily, 2, '2027-01-31'));

        self::assertSame(['2027-01-11 08:00', '2027-01-13 08:00'], self::starts(Calendar::dates($daily, self::utc('2027-01-10'), self::utc('2027-01-14'))));
    }

    public function testAnAllDayEventIsADateWithoutTime(): void
    {
        $fest = EventFixtures::event('2027-05-14 00:00:00', '2027-05-16 00:00:00', allDay: true);

        $dates = Calendar::dates($fest, self::utc('2027-05-01'), self::utc('2027-06-01'));

        self::assertIsArray($dates);
        self::assertSame([['2027-05-14', '2027-05-16']], array_map(static fn (Occurrence $date): array => [$date->startsAt->format('Y-m-d'), $date->endsAt->format('Y-m-d')], $dates));
        $feed = self::unfolded(Calendar::feed([$fest], self::utc('2027-01-01')));
        self::assertStringContainsString("DTSTART;VALUE=DATE:20270514\r\n", $feed);
        self::assertStringContainsString("DTEND;VALUE=DATE:20270517\r\n", $feed, 'DTEND of a date is the day after the last day.');
    }

    public function testTheFeedWritesExactTimesInTheInstanceTimeZone(): void
    {
        $feed = self::unfolded(Calendar::feed([EventFixtures::event()], self::utc('2027-01-01')));

        self::assertStringContainsString("DTSTART;TZID=Europe/Berlin:20270116T201500\r\n", $feed);
        self::assertStringContainsString("DTEND;TZID=Europe/Berlin:20270117T000000\r\n", $feed);
        self::assertStringContainsString("BEGIN:VTIMEZONE\r\nTZID:Europe/Berlin\r\n", $feed);
        self::assertStringContainsString("TZOFFSETFROM:+0100\r\nTZOFFSETTO:+0200\r\n", $feed);
        self::assertStringContainsString("UID:e-1\r\n", $feed);
        self::assertStringContainsString("SEQUENCE:3\r\n", $feed);
        self::assertStringContainsString("SUMMARY:Weihnachtskneipe\r\nSTATUS:CONFIRMED\r\nTRANSP:OPAQUE\r\n", $feed);
    }

    public function testTheLocationJoinsNameAndAddressWithAnEscapedComma(): void
    {
        $feed = self::unfolded(Calendar::feed([EventFixtures::event(address: 'Hauptstraße 1, 12345 Musterstadt', dressCode: 'Vollwichs')], self::utc('2027-01-01')));

        self::assertStringContainsString("LOCATION:Kneipsaal\\, Hauptstraße 1\\, 12345 Musterstadt\r\n", $feed);
        self::assertStringContainsString("DESCRIPTION:Mit Gästen.\\n\\nDresscode: Vollwichs\r\n", $feed);
    }

    public function testACancelledEventStaysWithAPrefixApplesCalendarShows(): void
    {
        $feed = self::unfolded(Calendar::feed([EventFixtures::event(cancelledAt: '2027-01-10 12:00:00')], self::utc('2027-01-01')));

        self::assertStringContainsString("SUMMARY:Abgesagt: Weihnachtskneipe\r\nSTATUS:CANCELLED\r\nTRANSP:TRANSPARENT\r\n", $feed);
    }

    public function testASeriesIsWrittenAsRuleWithItsSkippedDates(): void
    {
        $stammtisch = EventFixtures::event('2027-03-17 19:00:00', '2027-03-17 22:00:00', recurrence: new Recurrence(Frequency::Weekly, 2, '2027-04-07'), skippedDates: ['2027-03-31']);

        $feed = self::unfolded(Calendar::feed([$stammtisch], self::utc('2027-01-01')));

        self::assertStringContainsString("RRULE:FREQ=WEEKLY;INTERVAL=2;UNTIL=20270407T215959Z\r\n", $feed);
        self::assertStringContainsString("EXDATE;TZID=Europe/Berlin:20270331T200000\r\n", $feed);
    }

    public function testACancelledDateIsACancelledCopyOfThatDateAtItsLocalTime(): void
    {
        // The series starts in winter time; the cancelled date is in summer time.
        $stammtisch = EventFixtures::event('2027-03-17 19:00:00', '2027-03-17 22:00:00', recurrence: new Recurrence(Frequency::Weekly, 2, '2027-04-07'), cancelledDates: ['2027-04-14', '2027-03-31']);

        $feed = self::unfolded(Calendar::feed([$stammtisch], self::utc('2027-01-01')));

        self::assertSame(1, substr_count($feed, "SUMMARY:Weihnachtskneipe\r\n"), 'The series itself stays.');
        self::assertStringContainsString("SUMMARY:Abgesagt: Weihnachtskneipe\r\nSTATUS:CANCELLED\r\n", $feed);
        self::assertStringContainsString("DTSTART;TZID=Europe/Berlin:20270331T200000\r\nDTEND;TZID=Europe/Berlin:20270331T230000\r\nRECURRENCE-ID;TZID=Europe/Berlin:20270331T200000\r\n", $feed);
        self::assertStringNotContainsString('EXDATE', $feed);
    }

    public function testACancelledDateOfAnAllDaySeriesIsADate(): void
    {
        $fahrt = EventFixtures::event('2027-05-01 00:00:00', '2027-05-02 00:00:00', allDay: true, recurrence: new Recurrence(Frequency::Monthly, 1, '2027-08-31'), cancelledDates: ['2027-07-01']);

        $feed = self::unfolded(Calendar::feed([$fahrt], self::utc('2027-01-01')));

        self::assertStringContainsString("DTSTART;VALUE=DATE:20270701\r\nDTEND;VALUE=DATE:20270703\r\nRECURRENCE-ID;VALUE=DATE:20270701\r\n", $feed);
    }

    /**
     * @param list<Occurrence>|object $dates
     *
     * @return list<string>
     */
    private static function starts(array|object $dates): array
    {
        self::assertIsArray($dates);

        return array_map(static fn (Occurrence $date): string => $date->startsAt->format('Y-m-d H:i'), $dates);
    }

    private static function utc(string $time): \DateTimeImmutable
    {
        return new \DateTimeImmutable($time, new \DateTimeZone('UTC'));
    }

    /**
     * The feed with its folded lines joined again (RFC 5545, 3.1).
     */
    private static function unfolded(string $feed): string
    {
        return str_replace("\r\n ", '', $feed);
    }
}
