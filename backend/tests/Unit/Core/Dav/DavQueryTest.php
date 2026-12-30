<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\Internal\CollectionType;
use Kcms\Core\Dav\Internal\DavBody;
use Kcms\Core\Dav\Internal\DavQuery;
use Kcms\Core\Dav\Internal\DavXml;
use Kcms\Core\Dav\Internal\ParseQueryFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The filters of queries (ADR 046): each is met exactly or refused.
 *
 * @internal
 *
 * @coversNothing
 */
final class DavQueryTest extends TestCase
{
    /** An event from 12:00 to 14:00 UTC. */
    private const array EVENT = ['2027-01-16 12:00:00', '2027-01-16 14:00:00'];

    #[DataProvider('filtersForAllEvents')]
    public function testAFilterWithoutConditionsMatchesEveryEvent(string $filter): void
    {
        self::assertTrue(self::asksFor($filter, ...self::EVENT));
        self::assertTrue(self::query($filter)->matches(null, null));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function filtersForAllEvents(): iterable
    {
        yield 'no filter' => [''];

        yield 'an empty filter' => ['<C:filter/>'];

        yield 'calendars' => ['<C:filter><C:comp-filter name="VCALENDAR"/></C:filter>'];

        yield 'events' => [self::component('VEVENT')];

        yield 'events in lower case' => [self::component('vevent')];
    }

    #[DataProvider('timeRanges')]
    public function testATimeRangeMatchesTheEventsThatOverlapIt(string $attributes, string $start, string $end, bool $matches): void
    {
        self::assertSame($matches, self::asksFor(self::component('VEVENT', '<C:time-range '.$attributes.'/>'), $start, $end));
    }

    /**
     * @return iterable<string, array{string, string, string, bool}>
     */
    public static function timeRanges(): iterable
    {
        yield 'around' => ['start="20270116T000000Z" end="20270117T000000Z"', ...self::EVENT, true];

        yield 'within' => ['start="20270116T123000Z" end="20270116T130000Z"', ...self::EVENT, true];

        yield 'over the start' => ['start="20270116T110000Z" end="20270116T120001Z"', ...self::EVENT, true];

        yield 'over the end' => ['start="20270116T135959Z" end="20270116T150000Z"', ...self::EVENT, true];

        yield 'up to the start' => ['start="20270116T110000Z" end="20270116T120000Z"', ...self::EVENT, false];

        yield 'from the end' => ['start="20270116T140000Z" end="20270116T150000Z"', ...self::EVENT, false];

        yield 'only a start before the end' => ['start="20270116T130000Z"', ...self::EVENT, true];

        yield 'only a start at the end' => ['start="20270116T140000Z"', ...self::EVENT, false];

        yield 'only an end after the start' => ['end="20270116T120001Z"', ...self::EVENT, true];

        yield 'only an end at the start' => ['end="20270116T120000Z"', ...self::EVENT, false];

        $moment = ['2027-01-16 12:00:00', '2027-01-16 12:00:00'];

        yield 'no duration, at the start' => ['start="20270116T120000Z" end="20270116T130000Z"', ...$moment, true];

        yield 'no duration, within' => ['start="20270116T110000Z" end="20270116T130000Z"', ...$moment, true];

        yield 'no duration, at the end' => ['start="20270116T110000Z" end="20270116T120000Z"', ...$moment, false];

        yield 'no duration, before' => ['start="20270116T120001Z"', ...$moment, false];
    }

    public function testAnItemWithoutATimeMatchesEveryRange(): void
    {
        self::assertTrue(self::query(self::component('VEVENT', '<C:time-range start="20270101T000000Z"/>'))->matches(null, null));
    }

    #[DataProvider('filtersForNothing')]
    public function testOtherComponentsMatchNothing(string $filter): void
    {
        self::assertFalse(self::asksFor($filter, ...self::EVENT));
        self::assertFalse(self::query($filter)->matches(null, null));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function filtersForNothing(): iterable
    {
        yield 'tasks' => [self::component('VTODO')];

        yield 'journals' => [self::component('VJOURNAL')];

        yield 'tasks in a time' => [self::component('VTODO', '<C:time-range start="20270101T000000Z"/>')];

        yield 'open tasks' => [self::component('VTODO', '<C:prop-filter name="COMPLETED"><C:is-not-defined/></C:prop-filter>')];
    }

    #[DataProvider('refusedFilters')]
    public function testOtherFiltersAreRefusedAndNotIgnored(string $filter, ParseQueryFailure $failure): void
    {
        self::assertSame($failure, DavQuery::parse(CollectionType::calendar(), self::body($filter)->filter));
    }

    /**
     * @return iterable<string, array{string, ParseQueryFailure}>
     */
    public static function refusedFilters(): iterable
    {
        $range = '<C:time-range start="20270101T000000Z"/>';
        foreach ([
            'a property' => self::component('VEVENT', '<C:prop-filter name="UID"><C:text-match>e-1</C:text-match></C:prop-filter>'),
            'a time and a property' => self::component('VEVENT', $range.'<C:prop-filter name="UID"/>'),
            'an alarm' => self::component('VEVENT', '<C:comp-filter name="VALARM">'.$range.'</C:comp-filter>'),
            'no events' => self::component('VEVENT', '<C:is-not-defined/>'),
            'no tasks' => self::component('VTODO', '<C:is-not-defined/>'),
            'time zones' => self::component('VTIMEZONE'),
            'two components' => '<C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="VEVENT"/><C:comp-filter name="VTODO"/></C:comp-filter></C:filter>',
            'a property of the calendar' => '<C:filter><C:comp-filter name="VCALENDAR"><C:prop-filter name="VERSION"/></C:comp-filter></C:filter>',
            'no calendar' => '<C:filter><C:comp-filter name="VCALENDAR"><C:is-not-defined/></C:comp-filter></C:filter>',
        ] as $name => $filter) {
            yield $name => [$filter, ParseQueryFailure::Unsupported];
        }
        foreach ([
            'events outside a calendar' => '<C:filter><C:comp-filter name="VEVENT"/></C:filter>',
            'two calendars' => '<C:filter><C:comp-filter name="VCALENDAR"/><C:comp-filter name="VCALENDAR"/></C:filter>',
            'a calendar without a name' => '<C:filter><C:comp-filter/></C:filter>',
            'a component without a name' => '<C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter/></C:comp-filter></C:filter>',
            'no component' => '<C:filter><C:prop-filter name="UID"/></C:filter>',
            'a range without times' => self::component('VEVENT', '<C:time-range/>'),
            'a local time' => self::component('VEVENT', '<C:time-range start="20270101T000000"/>'),
            'a date' => self::component('VEVENT', '<C:time-range start="20270101"/>'),
            'a day that does not exist' => self::component('VEVENT', '<C:time-range start="20270231T000000Z"/>'),
            'an invalid end' => self::component('VEVENT', '<C:time-range start="20270101T000000Z" end="tomorrow"/>'),
            'an end before the start' => self::component('VEVENT', '<C:time-range start="20270102T000000Z" end="20270101T000000Z"/>'),
            'an end at the start' => self::component('VEVENT', '<C:time-range start="20270101T000000Z" end="20270101T000000Z"/>'),
            'an invalid time of tasks' => self::component('VTODO', '<C:time-range start="today"/>'),
        ] as $name => $filter) {
            yield $name => [$filter, ParseQueryFailure::Malformed];
        }
    }

    public function testAddressBooksSupportNoCondition(): void
    {
        self::assertInstanceOf(DavQuery::class, DavQuery::parse(CollectionType::addressBook(), []));
        self::assertSame(ParseQueryFailure::Unsupported, DavQuery::parse(CollectionType::addressBook(), self::body(self::component('VEVENT'))->filter));
    }

    private static function component(string $name, string $conditions = ''): string
    {
        return '<C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="'.$name.'">'.$conditions.'</C:comp-filter></C:comp-filter></C:filter>';
    }

    private static function asksFor(string $filter, string $start, string $end): bool
    {
        $utc = new \DateTimeZone('UTC');

        return self::query($filter)->matches(new \DateTimeImmutable($start, $utc), new \DateTimeImmutable($end, $utc));
    }

    private static function query(string $filter): DavQuery
    {
        $query = DavQuery::parse(CollectionType::calendar(), self::body($filter)->filter);
        self::assertInstanceOf(DavQuery::class, $query);

        return $query;
    }

    private static function body(string $filter): DavBody
    {
        $body = DavXml::parse('<C:calendar-query xmlns:C="urn:ietf:params:xml:ns:caldav">'.$filter.'</C:calendar-query>');
        self::assertInstanceOf(DavBody::class, $body);

        return $body;
    }
}
