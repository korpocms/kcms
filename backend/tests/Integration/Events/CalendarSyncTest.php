<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Events;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Dav\PublicApi\DavServer;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\CreatedDevice;
use Kcms\Features\Events\Domain\PublicApi\EventInput;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Events\Domain\PublicApi\EventView;
use Kcms\Features\Events\Presentation\Dav\CalendarCollection;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\NoSemesters;
use Psr\Log\NullLogger;

/**
 * Calendar sync (ADR 046) through the kernel with the devices of a real
 * account. The request bodies are modelled on what iOS, macOS, and DAVx5
 * are known to ask for; they are written by hand, not captured.
 *
 * Ben sees internal events through the status of his own member. He has no
 * permission to sync contacts.
 *
 * @internal
 *
 * @coversNothing
 */
final class CalendarSyncTest extends DatabaseTestCase
{
    private const string CALENDAR = '/dav/calendars/events/';

    private const string OFFIZIELL = '0b11a700-0000-4000-8000-000000000002';

    /** Modelled on the first request of iOS and macOS. */
    private const string APPLE_PRINCIPAL = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:current-user-principal/><A:principal-URL/><A:resourcetype/></A:prop></A:propfind>';

    /** Modelled on the second request of iOS and macOS, sent to the principal. */
    private const string APPLE_HOME = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><B:calendar-home-set xmlns:B="urn:ietf:params:xml:ns:caldav"/><B:calendar-user-address-set xmlns:B="urn:ietf:params:xml:ns:caldav"/><A:current-user-principal/><A:displayname/><C:dropbox-home-URL xmlns:C="http://calendarserver.org/ns/"/><A:principal-collection-set/><A:principal-URL/><A:resource-id/><B:schedule-inbox-URL xmlns:B="urn:ietf:params:xml:ns:caldav"/><A:supported-report-set/></A:prop></A:propfind>';

    /** Modelled on the request with which iOS and macOS list the calendars. */
    private const string APPLE_CALENDARS = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:add-member/><D:calendar-color xmlns:D="http://apple.com/ns/ical/"/><B:calendar-description xmlns:B="urn:ietf:params:xml:ns:caldav"/><B:calendar-timezone xmlns:B="urn:ietf:params:xml:ns:caldav"/><A:current-user-privilege-set/><A:displayname/><C:getctag xmlns:C="http://calendarserver.org/ns/"/><A:owner/><A:resourcetype/><B:supported-calendar-component-set xmlns:B="urn:ietf:params:xml:ns:caldav"/><A:supported-report-set/><A:sync-token/></A:prop></A:propfind>';

    /** Modelled on the listing of iOS and macOS. */
    private const string APPLE_LISTING = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:getetag/><A:resourcetype/></A:prop></A:propfind>';

    /** Modelled on the discovery of DAVx5. */
    private const string DAVX5_DISCOVERY = '<?xml version=\'1.0\' encoding=\'UTF-8\' ?><propfind xmlns="DAV:" xmlns:CAL="urn:ietf:params:xml:ns:caldav" xmlns:CARD="urn:ietf:params:xml:ns:carddav"><prop><resourcetype /><displayname /><CAL:calendar-home-set /><CAL:supported-calendar-component-set /><current-user-privilege-set /><current-user-principal /></prop></propfind>';

    /** Modelled on the state request of DAVx5. */
    private const string DAVX5_STATE = '<?xml version=\'1.0\' encoding=\'UTF-8\' ?><propfind xmlns="DAV:" xmlns:CAL="urn:ietf:params:xml:ns:caldav"><prop><CAL:max-resource-size /><supported-report-set /><n0:getctag xmlns:n0="http://calendarserver.org/ns/" /><sync-token /></prop></propfind>';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<string> */
    private array $eventIds = [];

    private string $benId;

    private string $benMemberId = '';

    private CreatedDevice $device;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->removeLeftoverTestRows();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-calendar-sync-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));

        $benId = $this->administrator()->createUser('ben@verein.example', 'Ben');
        self::assertIsString($benId);
        $this->benId = $benId;
        $member = $this->members()->saveMember(null, 'Ben', 'Kalender', $this->testStatus(), '2025-10-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->benMemberId = $member->id;
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$benId, $member->id]);
        $this->permitInternal(true);
        $device = $this->access($benId, [])->createDevice('iPhone');
        self::assertInstanceOf(CreatedDevice::class, $device);
        $this->device = $device;
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $this->restoreAccessRows();
        $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$this->benMemberId]);
        $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$this->benMemberId]);
        foreach ($this->eventIds as $id) {
            $connection->executeStatement('DELETE FROM events_event WHERE id = ?', [$id]);
        }
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAnAppleDeviceFindsTheCalendarAndLoadsTheEvents(): void
    {
        $kneipe = $this->event('Weihnachtskneipe');

        $root = $this->sync('PROPFIND', '/dav/', self::APPLE_PRINCIPAL, '0');
        self::assertSame('/dav/me/', self::text($root, '//d:current-user-principal/d:href'));
        self::assertSame('1, 3, addressbook, calendar-access', $root->header('DAV'));
        $principal = $this->sync('PROPFIND', '/dav/me/', self::APPLE_HOME, '0');
        self::assertSame('/dav/calendars/', self::text($principal, '//cal:calendar-home-set/d:href'));
        $calendars = $this->sync('PROPFIND', '/dav/calendars/', self::APPLE_CALENDARS, '1');
        self::assertSame([self::CALENDAR], self::texts($calendars, '//d:response[.//cal:calendar]/d:href'));
        self::assertSame(['read'], self::names($calendars, '//d:response[.//cal:calendar]//d:privilege/*'));
        self::assertSame(['VEVENT'], self::texts($calendars, '//cal:comp/@name'));

        $etags = $this->etags();
        self::assertArrayHasKey(self::path($kneipe), $etags);

        $loaded = $this->sync('REPORT', self::CALENDAR, self::multiget([self::path($kneipe)]), '1');
        self::assertSame([self::path($kneipe)], self::texts($loaded, '//d:response/d:href'));
        self::assertSame($etags[self::path($kneipe)], self::text($loaded, '//d:getetag'));
        $ics = self::text($loaded, '//cal:calendar-data');
        self::assertStringContainsString('UID:'.$kneipe."\r\n", $ics);
        self::assertStringContainsString("SUMMARY:Weihnachtskneipe\r\n", $ics);
        self::assertStringContainsString("DTSTART;TZID=Europe/Berlin:21890116T201500\r\n", $ics);
    }

    public function testDavx5FindsTheCalendarAndItsState(): void
    {
        $principal = $this->sync('PROPFIND', '/dav/', self::DAVX5_DISCOVERY, '0');
        self::assertSame('/dav/me/', self::text($principal, '//d:current-user-principal/d:href'));
        $home = $this->sync('PROPFIND', '/dav/me/', self::DAVX5_DISCOVERY, '0');
        self::assertSame('/dav/calendars/', self::text($home, '//cal:calendar-home-set/d:href'));
        $calendars = $this->sync('PROPFIND', '/dav/calendars/', self::DAVX5_DISCOVERY, '1');
        self::assertSame(['Veranstaltungen'], self::texts($calendars, '//d:response[.//cal:calendar]//d:displayname'));

        $state = $this->sync('PROPFIND', self::CALENDAR, self::DAVX5_STATE, '0');
        self::assertSame(['calendar-multiget', 'calendar-query'], self::names($state, '//d:report/*'));
        self::assertNotSame('', self::text($state, '//cs:getctag'));
        self::assertSame(['max-resource-size', 'sync-token'], self::names($state, '//d:propstat[contains(d:status, "404")]/d:prop/*'));
    }

    public function testAMultigetReportsMissingEvents(): void
    {
        $kneipe = $this->event('Weihnachtskneipe');
        $missing = [self::CALENDAR.'unknown.ics', '/dav/books/members/'.$kneipe.'.vcf'];

        $response = $this->sync('REPORT', self::CALENDAR, self::multiget(['https://kcms.test'.self::path($kneipe), ...$missing]));

        self::assertSame([self::path($kneipe)], self::texts($response, '//d:response[d:propstat]/d:href'));
        self::assertSame($missing, self::texts($response, '//d:response[contains(d:status, "404")]/d:href'));
    }

    public function testAQueryReturnsTheEventsOfItsTimeRange(): void
    {
        $january = $this->event('Im Januar');
        $february = $this->event('Im Februar', start: '2189-02-16T19:15:00Z');
        // Midnight of the day in Berlin is 23:00 UTC of the day before.
        $allDay = $this->event('Ganztägig', start: '2189-03-09T23:00:00Z', end: '2189-03-10T23:00:00Z', allDay: true);
        $find = fn (string $condition): array => self::texts($this->sync('REPORT', self::CALENDAR, self::query($condition)), '//d:response/d:href');
        $range = static fn (string $start, string $end): string => '<C:comp-filter name="VEVENT"><C:time-range start="'.$start.'" end="'.$end.'"/></C:comp-filter>';

        self::assertSame([self::path($january)], $find($range('21890101T000000Z', '21890201T000000Z')));
        self::assertSame([self::path($february)], $find($range('21890216T220000Z', '21890217T000000Z')), 'It is still going on.');
        self::assertSame([], $find($range('21890309T220000Z', '21890309T230000Z')));
        self::assertSame([self::path($allDay)], $find($range('21890311T225900Z', '21890312T000000Z')), 'Its last day is the 11th.');
        self::assertSame([], $find($range('21890311T230000Z', '21890312T000000Z')));
        self::assertSame([], $find('<C:comp-filter name="VTODO"/>'));
        self::assertSame(array_keys($this->etags()), $find('<C:comp-filter name="VEVENT"/>'));

        $refused = $this->sync('REPORT', self::CALENDAR, self::query('<C:comp-filter name="VEVENT"><C:prop-filter name="UID"/></C:comp-filter>'));
        self::assertSame(403, $refused->status);
        self::assertStringContainsString('supported-filter', $refused->body);
    }

    public function testInternalEventsNeedTheirPermission(): void
    {
        $public = $this->event('Offener Abend');
        $internal = $this->event('Convent', isPublic: false);
        $etags = $this->etags();
        self::assertArrayHasKey(self::path($internal), $etags);

        $this->permitInternal(false);
        self::assertArrayHasKey(self::path($public), $this->etags());
        self::assertArrayNotHasKey(self::path($internal), $this->etags());
        self::assertSame(404, $this->sync('GET', self::path($internal))->status);

        $this->permitInternal(true);
        self::assertSame($etags, $this->etags());
    }

    public function testOnlyEventsFromOneYearBackOnwardAreInTheCalendar(): void
    {
        $recent = $this->event('Vor elf Monaten', start: new \DateTimeImmutable('-330 days')->format(\DateTimeInterface::ATOM));
        $old = $this->event('Vor 13 Monaten', start: new \DateTimeImmutable('-400 days')->format(\DateTimeInterface::ATOM));

        self::assertArrayHasKey(self::path($recent), $this->etags());
        self::assertArrayNotHasKey(self::path($old), $this->etags());
    }

    public function testAChangeACancellationAndADeletionChangeOneEventAndTheCalendar(): void
    {
        $kneipe = $this->event('Weihnachtskneipe');
        $convent = $this->event('Convent');
        $etags = $this->etags();
        $version = $this->version();
        self::assertSame($etags, $this->etags());
        self::assertSame($version, $this->version(), 'Nothing changed.');

        $this->event('Silvesterkneipe', id: $kneipe);
        $changed = $this->etags();
        self::assertSame([self::path($kneipe)], array_keys(array_diff_assoc($changed, $etags)));
        $changedVersion = $this->version();
        self::assertNotSame($version, $changedVersion);

        $this->event('Silvesterkneipe', id: $kneipe, cancelled: true);
        $cancelled = $this->etags();
        self::assertSame([self::path($kneipe)], array_keys(array_diff_assoc($cancelled, $changed)));
        $cancelledVersion = $this->version();
        self::assertNotSame($changedVersion, $cancelledVersion);
        self::assertStringContainsString("SUMMARY:Abgesagt: Silvesterkneipe\r\nSTATUS:CANCELLED\r\n", $this->sync('GET', self::path($kneipe))->body);

        self::assertNull($this->events()->deleteEvent($kneipe));
        self::assertSame([self::path($kneipe)], array_keys(array_diff_key($cancelled, $this->etags())));
        self::assertArrayHasKey(self::path($convent), $this->etags());
        self::assertNotSame($cancelledVersion, $this->version());
        self::assertSame(404, $this->sync('GET', self::path($kneipe))->status);
    }

    public function testNothingChangesOnLaterDays(): void
    {
        $this->event('Weihnachtskneipe');
        $this->event('Ganztägig', allDay: true);
        $this->event('Im nächsten Jahr', start: '2190-06-16T19:15:00Z');
        // Only tests put events into these years, so none leaves the calendar between the days.
        $request = new Request('PROPFIND', self::CALENDAR, ['depth' => '1'], '<propfind xmlns="DAV:" xmlns:cs="http://calendarserver.org/ns/"><prop><getetag/><cs:getctag/></prop></propfind>');
        $on = fn (string $day): string => new DavServer(null, [new CalendarCollection($this->events(new FrozenClock(new \DateTimeImmutable($day.' 12:00:00', new \DateTimeZone('UTC')))), null)])->respond($request)->body;

        $first = $on('2150-12-31');
        self::assertSame(3, substr_count($first, '.ics</d:href>'));
        self::assertSame($first, $on('2151-01-01'), 'The next day, in another year.');
        self::assertSame($first, $on('2170-07-01'));
    }

    public function testARevokedDeviceGetsAnEmptyCalendar(): void
    {
        $kneipe = $this->event('Öffentliche Kneipe');
        self::assertArrayHasKey(self::path($kneipe), $this->etags());

        self::assertNull($this->access($this->benId, [])->revokeDevice($this->device->device->id));

        $this->assertEmptyCalendar($kneipe);
    }

    public function testABlockedAccountGetsAnEmptyCalendar(): void
    {
        $kneipe = $this->event('Öffentliche Kneipe');
        self::assertArrayHasKey(self::path($kneipe), $this->etags());

        self::assertNull($this->administrator()->setBlocked($this->benId, true));

        $this->assertEmptyCalendar($kneipe);
    }

    public function testWithoutThePermissionForContactsOnlyTheAddressBookIsEmpty(): void
    {
        $kneipe = $this->event('Weihnachtskneipe');

        $books = $this->sync('PROPFIND', '/dav/books/members/', self::APPLE_LISTING);
        self::assertSame(['/dav/books/members/'], self::texts($books, '//d:response/d:href'));
        self::assertArrayHasKey(self::path($kneipe), $this->etags());
    }

    public function testADatabaseFailureIsAnErrorAndNotAnEmptyCalendar(): void
    {
        $connection = $this->persistence->connection();
        $path = self::path($this->event('Weihnachtskneipe'));
        // Only the events read this column, so the login still works.
        $connection->executeStatement('ALTER TABLE events_event RENAME COLUMN ends_at TO ends_at_gone');

        try {
            $responses = [
                $this->sync('PROPFIND', '/dav/calendars/', self::APPLE_CALENDARS),
                $this->sync('PROPFIND', self::CALENDAR, self::APPLE_LISTING),
                $this->sync('PROPFIND', self::CALENDAR, self::DAVX5_STATE, '0'),
                $this->sync('REPORT', self::CALENDAR, self::multiget([$path])),
                $this->sync('REPORT', self::CALENDAR, self::query('<C:comp-filter name="VEVENT"/>')),
                $this->sync('GET', $path),
            ];
            $books = $this->sync('PROPFIND', '/dav/books/', self::APPLE_LISTING);
        } finally {
            $connection->executeStatement('ALTER TABLE events_event RENAME COLUMN ends_at_gone TO ends_at');
        }

        foreach ($responses as $response) {
            self::assertSame(500, $response->status);
            self::assertStringNotContainsString('multistatus', $response->body);
            self::assertNotNull($response->header('DAV'), 'The device was logged in: the events failed.');
        }
        self::assertSame(207, $books->status, 'The address books do not need the events.');
    }

    public function testADeviceCannotWrite(): void
    {
        $path = self::path($this->event('Weihnachtskneipe'));
        $etags = $this->etags();

        foreach (['PUT', 'DELETE', 'PROPPATCH', 'MKCALENDAR', 'MOVE', 'POST'] as $method) {
            $response = $this->sync($method, $path, 'BEGIN:VCALENDAR');

            self::assertSame(403, $response->status);
            self::assertStringContainsString('need-privileges', $response->body);
        }
        self::assertSame($etags, $this->etags());
    }

    /**
     * The calendar is still found, but has no event, not even a public one.
     */
    private function assertEmptyCalendar(string $eventId): void
    {
        self::assertSame('/dav/calendars/', self::text($this->sync('PROPFIND', '/dav/me/', self::APPLE_HOME, '0'), '//cal:calendar-home-set/d:href'));
        self::assertSame([self::CALENDAR], self::texts($this->sync('PROPFIND', '/dav/calendars/', self::APPLE_CALENDARS), '//d:response[.//cal:calendar]/d:href'));
        self::assertSame([], $this->etags());
        self::assertSame([], self::texts($this->sync('REPORT', self::CALENDAR, self::query('<C:comp-filter name="VEVENT"/>')), '//d:response'));
        self::assertSame(404, $this->sync('GET', self::path($eventId))->status);
    }

    /**
     * @return array<string, string> the entity tag of every event by its path
     */
    private function etags(): array
    {
        $listing = $this->sync('PROPFIND', self::CALENDAR, self::APPLE_LISTING);
        $hrefs = self::texts($listing, '//d:response/d:href');
        self::assertSame(self::CALENDAR, array_shift($hrefs));

        return array_combine($hrefs, self::texts($listing, '//d:getetag[text()]'));
    }

    private function version(): string
    {
        return self::text($this->sync('PROPFIND', self::CALENDAR, self::DAVX5_STATE, '0'), '//cs:getctag');
    }

    private function sync(string $method, string $path, string $body = '', string $depth = '1'): Response
    {
        return $this->kernel()->respondToDav(new Request($method, $path, [
            'host' => 'kcms.test',
            'authorization' => 'Basic '.base64_encode('ben@verein.example:'.$this->device->password),
            'content-type' => 'text/xml; charset=utf-8',
            'depth' => $depth,
        ], $body));
    }

    /**
     * Modelled on the request with which iOS, macOS, and DAVx5 load events.
     *
     * @param list<string> $hrefs
     */
    private static function multiget(array $hrefs): string
    {
        return '<?xml version="1.0" encoding="UTF-8"?><B:calendar-multiget xmlns:B="urn:ietf:params:xml:ns:caldav"><A:prop xmlns:A="DAV:"><A:getetag/><B:calendar-data/></A:prop>'
            .implode('', array_map(static fn (string $href): string => '<A:href xmlns:A="DAV:">'.$href.'</A:href>', $hrefs))
            .'</B:calendar-multiget>';
    }

    /**
     * Modelled on the request with which apps look for events.
     */
    private static function query(string $condition): string
    {
        return '<?xml version="1.0" encoding="UTF-8"?><C:calendar-query xmlns:C="urn:ietf:params:xml:ns:caldav"><A:prop xmlns:A="DAV:"><A:getetag/></A:prop><C:filter><C:comp-filter name="VCALENDAR">'.$condition.'</C:comp-filter></C:filter></C:calendar-query>';
    }

    private static function text(Response $response, string $expression): string
    {
        $texts = self::texts($response, $expression);
        self::assertCount(1, $texts, $expression.' in '.$response->body);

        return $texts[0];
    }

    /**
     * @return list<string>
     */
    private static function texts(Response $response, string $expression): array
    {
        return array_map(static fn (\DOMNode $node): string => (string) $node->textContent, self::nodes($response, $expression));
    }

    /**
     * @return list<string> the sorted element names without their namespace
     */
    private static function names(Response $response, string $expression): array
    {
        $names = array_map(static fn (\DOMNode $node): string => (string) $node->localName, self::nodes($response, $expression));
        sort($names);

        return $names;
    }

    /**
     * @return list<\DOMNode>
     */
    private static function nodes(Response $response, string $expression): array
    {
        self::assertSame(207, $response->status, $response->body);
        $document = new \DOMDocument();
        self::assertTrue($document->loadXML($response->body));
        $xpath = new \DOMXPath($document);
        $xpath->registerNamespace('d', 'DAV:');
        $xpath->registerNamespace('card', 'urn:ietf:params:xml:ns:carddav');
        $xpath->registerNamespace('cal', 'urn:ietf:params:xml:ns:caldav');
        $xpath->registerNamespace('cs', 'http://calendarserver.org/ns/');
        $nodes = $xpath->query($expression);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);

        return array_values(array_filter(iterator_to_array($nodes), static fn (mixed $node): bool => $node instanceof \DOMNode));
    }

    private static function path(string $eventId): string
    {
        return self::CALENDAR.$eventId.'.ics';
    }

    /**
     * Saves an event of four hours in the year 2189, where only tests put
     * events.
     */
    private function event(string $title, ?string $id = null, string $start = '2189-01-16T19:15:00Z', ?string $end = null, bool $allDay = false, bool $isPublic = true, bool $cancelled = false): string
    {
        $startsAt = new \DateTimeImmutable($start);
        $event = $this->events()->saveEvent(new EventInput($id, $title, '', 'Kneipsaal', '', '', $startsAt, null === $end ? $startsAt->modify('+4 hours') : new \DateTimeImmutable($end), $allDay, $isPublic, self::OFFIZIELL, $cancelled, null));
        self::assertInstanceOf(EventView::class, $event);
        $this->eventIds[] = $event->id;

        return $event->id;
    }

    private function permitInternal(bool $permitted): void
    {
        $group = 'members.status:'.$this->testStatus();
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM access_group_permission WHERE group_ref = ?', [$group]);
        if ($permitted) {
            $connection->executeStatement('INSERT INTO access_group_permission (group_ref, permission) VALUES (?, ?)', [$group, 'events.internal.view']);
        }
    }

    /**
     * The events for someone who manages them.
     */
    private function events(?Clock $clock = null): EventsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['events.view', 'events.internal.view', 'events.manage']));

        return new EventsFacade($this->persistence, $clock ?? $this->kernel()->clock(), $security, new NullLogger(), new NoSemesters());
    }

    private function members(): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.view', 'members.all.manage']));

        return new MembersFacade($this->persistence, $this->kernel()->clock(), $security, new NullLogger());
    }

    private function administrator(): AccessFacade
    {
        return $this->access('u-administrator', [AccessPermission::ManageUsers->value, AccessPermission::AdministerUsers->value]);
    }

    /**
     * @param list<string> $permissions
     */
    private function access(string $userId, array $permissions): AccessFacade
    {
        $kernel = $this->kernel();
        $mailer = $kernel->mailer();
        self::assertNotNull($mailer);
        $reference = UserReference::parse($userId);
        self::assertInstanceOf(UserReference::class, $reference);
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user($reference, $permissions));

        return new AccessFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, AccessPermission::cases(), [], new FixedParallelRequestLimit());
    }

    private function kernel(): Kernel
    {
        $environment = array_filter(getenv(), is_string(...));
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
    }
}
