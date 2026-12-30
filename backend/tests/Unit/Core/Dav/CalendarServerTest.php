<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;
use Kcms\Core\Dav\PublicApi\DavServer;
use Kcms\Core\Dav\PublicApi\DavSpan;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use PHPUnit\Framework\TestCase;

/**
 * The answers below /dav/ for a calendar next to an address book
 * (ADR 046). DavServerTest covers what both have in common.
 *
 * @internal
 *
 * @coversNothing
 */
final class CalendarServerTest extends TestCase
{
    private const string CALENDAR = '/dav/calendars/events/';

    private const string PROPERTIES = '<propfind xmlns="DAV:"><prop><resourcetype/></prop></propfind>';

    public function testThePropertiesOfTheCalendar(): void
    {
        $response = self::server([])->respond(new Request('PROPFIND', self::CALENDAR, ['depth' => '0'], <<<'XML'
            <d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop>
              <d:resourcetype/><d:displayname/><d:supported-report-set/><d:current-user-privilege-set/>
              <c:supported-calendar-component-set/><c:supported-calendar-data/><c:calendar-timezone/>
            </d:prop></d:propfind>
            XML));

        self::assertSame(207, $response->status);
        self::assertXmlStringEqualsXmlString(<<<'XML'
            <d:multistatus xmlns:d="DAV:" xmlns:card="urn:ietf:params:xml:ns:carddav" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/"><d:response>
              <d:href>/dav/calendars/events/</d:href>
              <d:propstat><d:prop>
                <d:resourcetype><d:collection/><cal:calendar/></d:resourcetype>
                <d:current-user-privilege-set><d:privilege><d:read/></d:privilege></d:current-user-privilege-set>
                <d:supported-report-set>
                  <d:supported-report><d:report><cal:calendar-multiget/></d:report></d:supported-report>
                  <d:supported-report><d:report><cal:calendar-query/></d:report></d:supported-report>
                </d:supported-report-set>
                <d:displayname>Veranstaltungen</d:displayname>
                <cal:supported-calendar-component-set><cal:comp name="VEVENT"/></cal:supported-calendar-component-set>
                <cal:supported-calendar-data><cal:calendar-data content-type="text/calendar" version="2.0"/></cal:supported-calendar-data>
              </d:prop><d:status>HTTP/1.1 200 OK</d:status></d:propstat>
              <d:propstat><d:prop><cal:calendar-timezone/></d:prop><d:status>HTTP/1.1 404 Not Found</d:status></d:propstat>
            </d:response></d:multistatus>
            XML, $response->body);
    }

    public function testThePrincipalLeadsToBothHomes(): void
    {
        $response = self::server([])->respond(new Request('PROPFIND', '/dav/me/', ['depth' => '0'], '<propfind xmlns="DAV:" xmlns:A="urn:ietf:params:xml:ns:carddav" xmlns:C="urn:ietf:params:xml:ns:caldav"><prop><A:addressbook-home-set/><C:calendar-home-set/></prop></propfind>'));

        self::assertStringContainsString('<card:addressbook-home-set><d:href>/dav/books/</d:href></card:addressbook-home-set>', str_replace(["\n", ' '], '', $response->body));
        self::assertStringContainsString('<cal:calendar-home-set><d:href>/dav/calendars/</d:href></cal:calendar-home-set>', str_replace(["\n", ' '], '', $response->body));
    }

    public function testEveryHomeReadsOnlyItsOwnCollections(): void
    {
        $noContacts = new DavServer(null, [new FakeAddressBook(DavCollectionUnavailable::ReadFailed), new FakeCalendar([])]);
        self::assertSame(['/dav/calendars/', self::CALENDAR], self::hrefs($noContacts->respond(new Request('PROPFIND', '/dav/calendars/', ['depth' => '1'], self::PROPERTIES))));
        self::assertSame(500, $noContacts->respond(new Request('PROPFIND', '/dav/books/', ['depth' => '1'], self::PROPERTIES))->status);

        $noEvents = self::server(DavCollectionUnavailable::ReadFailed);
        self::assertSame(['/dav/books/', '/dav/books/members/'], self::hrefs($noEvents->respond(new Request('PROPFIND', '/dav/books/', ['depth' => '1'], self::PROPERTIES))));
        foreach ([['PROPFIND', '/dav/calendars/', self::PROPERTIES], ['PROPFIND', self::CALENDAR, self::PROPERTIES], ['REPORT', self::CALENDAR, self::query('')], ['GET', self::CALENDAR.'e-1.ics', '']] as [$method, $path, $body]) {
            self::assertSame(500, $noEvents->respond(new Request($method, $path, ['depth' => '1'], $body))->status, $method.' '.$path);
        }
    }

    public function testEventsAreLoadedAndDownloaded(): void
    {
        $server = self::server([self::event('e-1', '2027-01-16')]);
        $path = self::CALENDAR.'e-1.ics';

        $event = $server->respond(new Request('GET', $path));
        self::assertSame([200, 'text/calendar; charset=utf-8', 'e-1 data'], [$event->status, $event->header('Content-Type'), $event->body]);

        $loaded = $server->respond(new Request('REPORT', self::CALENDAR, [], '<C:calendar-multiget xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><prop><getetag/><C:calendar-data><C:expand start="20270101T000000Z" end="20280101T000000Z"/></C:calendar-data></prop><href>'.$path.'</href><href>'.self::CALENDAR.'e-9.ics</href></C:calendar-multiget>'));
        self::assertSame([$path, self::CALENDAR.'e-9.ics'], self::hrefs($loaded));
        self::assertStringContainsString('<cal:calendar-data>e-1 data</cal:calendar-data>', $loaded->body);
    }

    public function testAQueryReturnsTheEventsInItsTimeRange(): void
    {
        $server = self::server([self::event('e-1', '2027-01-16'), self::event('e-2', '2027-02-16')]);
        $answer = static fn (string $filter): array => self::hrefs($server->respond(new Request('REPORT', self::CALENDAR, ['depth' => '1'], self::query($filter))));

        self::assertSame([self::CALENDAR.'e-1.ics', self::CALENDAR.'e-2.ics'], $answer(''));
        self::assertSame([self::CALENDAR.'e-2.ics'], $answer(self::component('VEVENT', '<C:time-range start="20270201T000000Z"/>')));
        self::assertSame([], $answer(self::component('VTODO')));
    }

    public function testAnUnknownConditionIsRefused(): void
    {
        foreach ([
            '<cal:supported-filter/>' => self::component('VEVENT', '<C:prop-filter name="UID"/>'),
            '<cal:valid-filter/>' => self::component('VEVENT', '<C:time-range start="today"/>'),
        ] as $condition => $filter) {
            $response = self::server([self::event('e-1', '2027-01-16')])->respond(new Request('REPORT', self::CALENDAR, [], self::query($filter)));

            self::assertSame(403, $response->status);
            self::assertStringContainsString($condition, $response->body);
        }
    }

    public function testACollectionRefusesTheReportsOfTheOtherKind(): void
    {
        foreach (['/dav/books/members/' => self::query(''), self::CALENDAR => '<C:addressbook-query xmlns:C="urn:ietf:params:xml:ns:carddav"/>', '/dav/calendars/' => self::query('')] as $path => $body) {
            $response = self::server([])->respond(new Request('REPORT', $path, [], $body));

            self::assertSame(403, $response->status, $path);
            self::assertStringContainsString('<d:supported-report/>', $response->body);
        }
    }

    private static function component(string $name, string $conditions = ''): string
    {
        return '<C:filter><C:comp-filter name="VCALENDAR"><C:comp-filter name="'.$name.'">'.$conditions.'</C:comp-filter></C:comp-filter></C:filter>';
    }

    private static function query(string $filter): string
    {
        return '<C:calendar-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:caldav"><prop><getetag/></prop>'.$filter.'</C:calendar-query>';
    }

    private static function event(string $id, string $day): DavItem
    {
        $start = new \DateTimeImmutable($day.' 20:00:00', new \DateTimeZone('UTC'));

        return new DavItem($id, $id.' data', new DavSpan($start, $start->modify('+2 hours')));
    }

    /**
     * @param DavCollectionUnavailable|list<DavItem> $events
     */
    private static function server(array|DavCollectionUnavailable $events): DavServer
    {
        return new DavServer(null, [new FakeAddressBook([]), new FakeCalendar($events)]);
    }

    /**
     * @return list<string> the resources of a multistatus
     */
    private static function hrefs(Response $response): array
    {
        self::assertSame(207, $response->status, $response->body);
        preg_match_all('#<d:response>\s*<d:href>([^<]*)</d:href>#', $response->body, $matches);

        return $matches[1];
    }
}
