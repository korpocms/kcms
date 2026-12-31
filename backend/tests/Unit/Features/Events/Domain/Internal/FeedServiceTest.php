<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Extensions\FurtherEntriesFailure;
use Kcms\Features\Events\Domain\Internal\Calendar;
use Kcms\Features\Events\Domain\Internal\CalendarFailure;
use Kcms\Features\Events\Domain\Internal\FeedAccountFailure;
use Kcms\Features\Events\Domain\Internal\FeedFailure;
use Kcms\Features\Events\Domain\Internal\FeedService;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\FeedAccess;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\EventFixtures;
use Kcms\Tests\Unit\Features\Events\Fakes\InMemoryEventStore;
use Kcms\Tests\Unit\Features\Events\Fakes\StubFurtherEntries;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The feeds and their tokens (ADR 038).
 *
 * @internal
 *
 * @coversNothing
 */
final class FeedServiceTest extends TestCase
{
    private InMemoryEventStore $store;

    private FeedService $feeds;

    protected function setUp(): void
    {
        $this->store = new InMemoryEventStore();
        $this->feeds = new FeedService($this->store, new FrozenClock());
    }

    public function testTheFeedHasOnlyTheEventsTheCallerSees(): void
    {
        $this->store->events = [
            'e-public' => EventFixtures::event(id: 'e-public'),
            'e-internal' => EventFixtures::event(isPublic: false, id: 'e-internal'),
        ];

        $public = $this->feeds->feed(static fn (Event $event): bool => $event->isPublic, null);
        $personal = $this->feeds->feed(static fn (Event $event): bool => true, null);

        self::assertIsString($public);
        self::assertIsString($personal);
        self::assertStringContainsString("UID:e-public\r\n", $public);
        self::assertStringNotContainsString('e-internal', $public);
        self::assertStringContainsString("UID:e-internal\r\n", $personal);
    }

    public function testTheCalendarHasTheEventsOfTheFeed(): void
    {
        $this->store->events = [
            'e-public' => EventFixtures::event(id: 'e-public'),
            'e-internal' => EventFixtures::event(isPublic: false, id: 'e-internal'),
        ];

        self::assertSame([$this->store->events['e-public']], $this->feeds->calendar(static fn (Event $event): bool => $event->isPublic, null));
        self::assertSame(array_values($this->store->events), $this->feeds->calendar(static fn (Event $event): bool => true, null));
    }

    public function testAFailureIsNeverAnEmptyCalendar(): void
    {
        $this->store->unavailable = true;

        self::assertSame(CalendarFailure::DatabaseFailed, $this->feeds->calendar(static fn (Event $event): bool => true, null));
        self::assertSame(FeedFailure::DatabaseFailed, $this->feeds->feed(static fn (Event $event): bool => true, null));
    }

    public function testTheDatesOfOtherFeaturesJoinTheEventsByStart(): void
    {
        $this->store->events = [
            'e-early' => EventFixtures::event(id: 'e-early'),
            'e-hidden' => EventFixtures::event(isPublic: false, id: 'e-hidden'),
            'e-late' => EventFixtures::event('2027-06-01 18:00:00', '2027-06-01 20:00:00', id: 'e-late'),
        ];
        $further = new StubFurtherEntries([StubFurtherEntries::entry(), StubFurtherEntries::entry('2027-05-20 17:00:00', '2027-05-20 21:59:59', isCancelled: true, id: 'other-2')]);
        $sees = static fn (Event $event): bool => $event->isPublic;

        $feed = $this->feeds->feed($sees, $further);
        $calendar = $this->feeds->calendar($sees, $further);

        self::assertIsString($feed);
        self::assertIsArray($calendar);
        self::assertSame(['e-early', 'other-1', 'other-2', 'e-late'], self::uids($feed), 'Whether the caller sees an event says nothing about them.');
        self::assertSame(['e-early', 'other-1', 'other-2', 'e-late'], array_map(static fn (Event $event): string => $event->id, $calendar));
        self::assertStringContainsString("SEQUENCE:2\r\nSUMMARY:125. Stiftungsfest\r\nSTATUS:CONFIRMED\r\nTRANSP:OPAQUE\r\nCLASS:PRIVATE\r\nLOCATION:Festsaal\r\nDESCRIPTION:Dresscode: Vollwichs\r\nDTSTART;TZID=Europe/Berlin:20270515T190000\r\nDTEND;TZID=Europe/Berlin:20270515T235959\r\n", $feed);
        self::assertStringContainsString("SUMMARY:Abgesagt: 125. Stiftungsfest\r\nSTATUS:CANCELLED\r\nTRANSP:TRANSPARENT\r\n", $feed);
    }

    /**
     * @param array{string, string} $lines the start and the end in the calendar
     * @param array{string, string} $span  the start and the first moment after it, in UTC
     */
    #[DataProvider('daysAroundTheClockChanges')]
    public function testFurtherEntriesKeepTheirDayWhenTheClocksChange(string $startsAt, string $endsAt, bool $allDay, array $lines, array $span): void
    {
        $further = new StubFurtherEntries([StubFurtherEntries::entry($startsAt, $endsAt, $allDay)]);

        $feed = $this->feeds->feed(static fn (Event $event): bool => true, $further);
        $calendar = $this->feeds->calendar(static fn (Event $event): bool => true, $further);

        self::assertIsString($feed);
        self::assertStringContainsString("DTSTART;{$lines[0]}\r\nDTEND;{$lines[1]}\r\n", $feed);
        self::assertIsArray($calendar);
        self::assertStringContainsString("DTSTART;{$lines[0]}\r\nDTEND;{$lines[1]}\r\n", Calendar::single($calendar[0]));
        self::assertSame($span, array_map(static fn (\DateTimeImmutable $time): string => $time->format('Y-m-d H:i:s'), Calendar::span($calendar[0])));
    }

    /**
     * @return iterable<string, array{string, string, bool, array{string, string}, array{string, string}}>
     */
    public static function daysAroundTheClockChanges(): iterable
    {
        // Summer time begins on 2027-03-28 and ends on 2027-10-31.
        yield 'timed, spring' => ['2027-03-28 00:30:00', '2027-03-28 21:59:59', false, ['TZID=Europe/Berlin:20270328T013000', 'TZID=Europe/Berlin:20270328T235959'], ['2027-03-28 00:30:00', '2027-03-28 21:59:59']];

        yield 'timed, autumn' => ['2027-10-30 22:30:00', '2027-10-31 22:59:59', false, ['TZID=Europe/Berlin:20271031T003000', 'TZID=Europe/Berlin:20271031T235959'], ['2027-10-30 22:30:00', '2027-10-31 22:59:59']];

        yield 'all-day, spring' => ['2027-03-27 23:00:00', '2027-03-27 23:00:00', true, ['VALUE=DATE:20270328', 'VALUE=DATE:20270329'], ['2027-03-27 23:00:00', '2027-03-28 22:00:00']];

        yield 'all-day, autumn' => ['2027-10-30 22:00:00', '2027-10-30 22:00:00', true, ['VALUE=DATE:20271031', 'VALUE=DATE:20271101'], ['2027-10-30 22:00:00', '2027-10-31 23:00:00']];
    }

    public function testDatesOfOtherFeaturesThatCannotBeReadFailTheWholeCalendar(): void
    {
        $this->store->events = ['e-1' => EventFixtures::event()];
        $further = new StubFurtherEntries(FurtherEntriesFailure::Failed);

        self::assertSame(FeedFailure::FurtherEntriesFailed, $this->feeds->feed(static fn (Event $event): bool => true, $further));
        self::assertSame(CalendarFailure::FurtherEntriesFailed, $this->feeds->calendar(static fn (Event $event): bool => true, $further));
    }

    public function testATokenStaysVisibleUntilItIsRenewed(): void
    {
        $opened = $this->feeds->openFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $opened);
        $token = $opened->token;
        self::assertMatchesRegularExpression('/^[A-Za-z0-9_-]{43}$/', $token);
        self::assertSame('u-1', $this->feeds->feedAccount($token));

        $again = $this->feeds->openFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $again);
        self::assertSame($token, $again->token);

        $renewed = $this->feeds->renewFeed('u-1');
        self::assertInstanceOf(FeedAccess::class, $renewed);
        self::assertSame(FeedAccountFailure::UnknownToken, $this->feeds->feedAccount($token));
        self::assertSame('u-1', $this->feeds->feedAccount($renewed->token));
        self::assertSame(FeedAccountFailure::UnknownToken, $this->feeds->feedAccount('events'));
    }

    /**
     * @return list<string>
     */
    private static function uids(string $feed): array
    {
        preg_match_all('/^UID:(.+?)\r$/m', $feed, $match);

        return $match[1];
    }
}
