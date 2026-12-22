<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Events;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * Events, Verbindlichkeiten, and the calendar feeds through the kernel
 * against the database (PRD 007, ADR 038). Every API response is checked
 * against the bundled spec. The test removes the rows it creates, so the
 * development data survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class EventsApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string UNKNOWN = '00000000-0000-4000-8000-000000000000';

    private const string OFFIZIELL = '0b11a700-0000-4000-8000-000000000002';

    private string $dataDirectory;

    private string $token = '';

    /** @var list<array{string, string}> */
    private array $created = [];

    /** @var list<string> */
    private array $feedAccounts = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->setAsideAccessRows();
        $this->feedAccounts = array_map(static fn (mixed $ref): string => is_string($ref) ? $ref : '', $this->persistence->connection()->fetchFirstColumn('SELECT user_ref FROM events_feed_token'));
        $this->dataDirectory = sys_get_temp_dir().'/kcms-events-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach (array_reverse($this->created) as [$table, $id]) {
            $connection->executeStatement('DELETE FROM '.$table.' WHERE id = ?', [$id]);
        }
        $known = [] === $this->feedAccounts ? "''" : implode(', ', array_map($connection->quote(...), $this->feedAccounts));
        $connection->executeStatement('DELETE FROM events_feed_token WHERE user_ref NOT IN ('.$known.')');
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAnInstallationStartsWithThreeVerbindlichkeiten(): void
    {
        $obligations = self::entries($this->call('v1/events.obligations.list', [], $this->token), 'obligations');

        self::assertSame(
            [['inoffiziell', 'io'], ['offiziell', 'o'], ['hochoffiziell', 'ho']],
            array_slice(array_map(static fn (array $obligation): array => [$obligation['displayName'], $obligation['abbreviation']], $obligations), 0, 3),
        );
    }

    public function testVerbindlichkeitenInUseStay(): void
    {
        $obligation = self::id($this->call('v1/events.obligations.save', ['id' => null, 'displayName' => 'Probeverbindlichkeit', 'abbreviation' => 'pv'], $this->token));
        $this->created[] = ['events_obligation', $obligation];
        $event = self::id($this->call('v1/events.save', self::event(['obligationId' => $obligation]), $this->token));
        $this->created[] = ['events_event', $event];

        $inUse = $this->call('v1/events.obligations.delete', ['id' => $obligation], $this->token);
        self::assertSame([422, 8], [$inUse->status, self::body($inUse)['code'] ?? null]);
        $ordered = array_column(self::entries($this->call('v1/events.obligations.reorder', ['ids' => [$obligation]], $this->token), 'obligations'), 'id');
        self::assertSame($obligation, $ordered[0]);

        $this->call('v1/events.delete', ['id' => $event], $this->token);
        self::assertSame(200, $this->call('v1/events.obligations.delete', ['id' => $obligation], $this->token)->status);
        $unknown = $this->call('v1/events.obligations.delete', ['id' => $obligation], $this->token);
        self::assertSame([422, 4], [$unknown->status, self::body($unknown)['code'] ?? null]);
    }

    public function testEventsCarryUtcTimesWithTheInstanceTimeZone(): void
    {
        $saved = self::body($this->call('v1/events.save', self::event(['startsAt' => '2189-01-16T20:15:00+01:00', 'endsAt' => '2189-01-17T00:00:00+01:00']), $this->token));
        self::assertIsString($saved['id']);
        $this->created[] = ['events_event', $saved['id']];

        self::assertSame(['2189-01-16T19:15:00Z', '2189-01-16T23:00:00Z', 'Europe/Berlin'], [$saved['startsAt'], $saved['endsAt'], $saved['timeZone']]);
        self::assertSame(['2189-01-16-weihnachtskneipe', 0, false], [$saved['slug'], $saved['sequence'], $saved['cancelled']]);
        self::assertSame(['id' => self::OFFIZIELL, 'displayName' => 'offiziell', 'abbreviation' => 'o'], $saved['obligation']);

        $changed = self::body($this->call('v1/events.save', self::event(['id' => $saved['id'], 'title' => 'Silvesterkneipe', 'cancelled' => true]), $this->token));
        self::assertSame(['2189-01-16-weihnachtskneipe', 1, true], [$changed['slug'], $changed['sequence'], $changed['cancelled']]);
        self::assertSame($changed, self::body($this->call('v1/events.get', ['id' => $saved['id']], $this->token)));

        $copy = self::body($this->call('v1/events.duplicate', ['id' => $saved['id']], $this->token));
        self::assertIsString($copy['id']);
        $this->created[] = ['events_event', $copy['id']];
        self::assertSame(['2189-01-16-silvesterkneipe', false, 0], [$copy['slug'], $copy['cancelled'], $copy['sequence']]);
    }

    public function testInvalidEventsAreRefusedWithTheirCode(): void
    {
        $cases = [
            2 => ['title' => ' '],
            3 => ['endsAt' => '2189-01-16T18:00:00Z'],
            4 => ['obligationId' => self::UNKNOWN],
            5 => ['recurrence' => ['frequency' => 'weekly', 'interval' => 1, 'until' => '2189-01-01']],
            1 => ['id' => self::UNKNOWN],
        ];

        foreach ($cases as $code => $change) {
            $refused = $this->call('v1/events.save', self::event($change), $this->token);
            self::assertSame([422, $code], [$refused->status, self::body($refused)['code'] ?? null], (string) json_encode($change));
        }
        self::assertSame(400, $this->call('v1/events.save', self::event(['recurrence' => ['frequency' => 'yearly', 'interval' => 1, 'until' => '2189-12-31']]), $this->token)->status);
    }

    public function testSeriesSkipDatesInTheListOfDates(): void
    {
        $series = self::id($this->call('v1/events.save', self::event([
            'title' => 'Stammtisch im Löwen',
            'address' => 'Probeweg 7, 12345 Musterstadt',
            'startsAt' => '2189-03-17T19:00:00Z',
            'endsAt' => '2189-03-17T22:00:00Z',
            'recurrence' => ['frequency' => 'weekly', 'interval' => 1, 'until' => '2189-04-14'],
        ]), $this->token));
        $this->created[] = ['events_event', $series];
        $later = self::id($this->call('v1/events.save', self::event(['startsAt' => '2189-05-01T18:00:00Z', 'endsAt' => '2189-05-01T22:00:00Z']), $this->token));
        $this->created[] = ['events_event', $later];

        $skipped = self::body($this->call('v1/events.skips.set', ['eventId' => $series, 'date' => '2189-03-24', 'skipped' => true], $this->token));
        self::assertSame([['2189-03-24'], 1], [$skipped['skippedDates'], $skipped['sequence']]);
        $outside = $this->call('v1/events.skips.set', ['eventId' => $series, 'date' => '2189-04-21', 'skipped' => true], $this->token);
        self::assertSame([422, 7], [$outside->status, self::body($outside)['code'] ?? null]);
        $single = $this->call('v1/events.skips.set', ['eventId' => $later, 'date' => '2189-05-01', 'skipped' => true], $this->token);
        self::assertSame([422, 6], [$single->status, self::body($single)['code'] ?? null]);

        $dates = self::body($this->call('v1/events.occurrences', ['from' => '2189-03-20', 'to' => '2189-04-15'], $this->token));
        self::assertSame(['Europe/Berlin', true, true], [$dates['timeZone'], $dates['canSeeInternal'], $dates['canManage']]);
        $stammtisch = array_values(array_filter(self::entries($this->call('v1/events.occurrences', ['from' => '2189-03-20', 'to' => '2189-04-15'], $this->token), 'occurrences'), static fn (array $date): bool => $date['eventId'] === $series));
        self::assertSame(
            [['2189-03-31', '2189-03-31T18:00:00Z'], ['2189-04-07', '2189-04-07T18:00:00Z'], ['2189-04-14', '2189-04-14T18:00:00Z']],
            array_map(static fn (array $date): array => [$date['date'], $date['startsAt']], $stammtisch),
            'The skipped date is left out; 20:00 stays 20:00 after the clocks change.',
        );
        $tooLong = $this->call('v1/events.occurrences', ['from' => '2189-01-01', 'to' => '2190-03-01'], $this->token);
        self::assertSame([422, 9], [$tooLong->status, self::body($tooLong)['code'] ?? null]);

        $inRange = self::body($this->call('v1/events.list', ['from' => '2189-03-01', 'to' => '2189-04-01', 'search' => null], $this->token));
        self::assertSame('Europe/Berlin', $inRange['timeZone']);
        self::assertIsArray($inRange['events']);
        self::assertContains($series, array_column($inRange['events'], 'id'));
        self::assertNotContains($later, array_column($inRange['events'], 'id'));
        self::assertSame([], self::entries($this->call('v1/events.list', ['from' => '2189-04-01', 'to' => '2189-05-01', 'search' => null], $this->token), 'events'), 'Only the first day of a series counts.');
        $found = array_column(self::entries($this->call('v1/events.list', ['from' => '2189-04-01', 'to' => '2189-04-02', 'search' => 'probeweg löwen'], $this->token), 'events'), 'id');
        self::assertSame([$series], $found, 'A search ignores the range and needs every word.');
        $backwards = $this->call('v1/events.list', ['from' => '2189-04-01', 'to' => '2189-03-01', 'search' => null], $this->token);
        self::assertSame([422, 9], [$backwards->status, self::body($backwards)['code'] ?? null]);

        $restored = self::body($this->call('v1/events.skips.set', ['eventId' => $series, 'date' => '2189-03-24', 'skipped' => false], $this->token));
        self::assertSame([[], 2], [$restored['skippedDates'], $restored['sequence']]);
        $again = array_values(array_filter(self::entries($this->call('v1/events.occurrences', ['from' => '2189-03-20', 'to' => '2189-03-31'], $this->token), 'occurrences'), static fn (array $date): bool => $date['eventId'] === $series));
        self::assertSame(['2189-03-24'], array_column($again, 'date'), 'A restored date takes place again.');
    }

    public function testACancelledDateStaysMarkedAsCancelled(): void
    {
        $series = self::id($this->call('v1/events.save', self::event([
            'startsAt' => '2189-03-17T19:00:00Z',
            'endsAt' => '2189-03-17T22:00:00Z',
            'recurrence' => ['frequency' => 'weekly', 'interval' => 1, 'until' => '2189-04-07'],
        ]), $this->token));
        $this->created[] = ['events_event', $series];

        $cancelled = self::body($this->call('v1/events.cancellations.set', ['eventId' => $series, 'date' => '2189-03-24', 'cancelled' => true], $this->token));
        self::assertSame([['2189-03-24'], false], [$cancelled['cancelledDates'], $cancelled['cancelled']]);
        $outside = $this->call('v1/events.cancellations.set', ['eventId' => $series, 'date' => '2189-04-14', 'cancelled' => true], $this->token);
        self::assertSame([422, 7], [$outside->status, self::body($outside)['code'] ?? null]);

        $dates = array_values(array_filter(self::entries($this->call('v1/events.occurrences', ['from' => '2189-03-17', 'to' => '2189-04-01'], $this->token), 'occurrences'), static fn (array $date): bool => $date['eventId'] === $series));
        self::assertSame(
            [['2189-03-17', false], ['2189-03-24', true], ['2189-03-31', false]],
            array_map(static fn (array $date): array => [$date['date'], $date['cancelled']], $dates),
        );

        $restored = self::body($this->call('v1/events.cancellations.set', ['eventId' => $series, 'date' => '2189-03-24', 'cancelled' => false], $this->token));
        self::assertSame([], $restored['cancelledDates']);
    }

    public function testVisitorsSeeOnlyPublicEventsWithoutTheirVerbindlichkeit(): void
    {
        $public = self::body($this->call('v1/events.save', self::event(['title' => 'Offener Abend', 'startsAt' => '2189-06-01T17:00:00Z', 'endsAt' => '2189-06-01T20:00:00Z']), $this->token));
        self::assertIsString($public['id']);
        $this->created[] = ['events_event', $public['id']];
        $internal = self::body($this->call('v1/events.save', self::event(['title' => 'Geheimer Convent', 'isPublic' => false, 'startsAt' => '2189-06-02T17:00:00Z', 'endsAt' => '2189-06-02T20:00:00Z']), $this->token));
        self::assertIsString($internal['id']);
        $this->created[] = ['events_event', $internal['id']];

        $semester = self::id($this->call('v1/semesters.save', ['id' => null, 'displayName' => 'SoSe 2189', 'startsOn' => '2189-04-01', 'endsOn' => '2189-09-30'], $this->token));
        $this->created[] = ['semesters_semester', $semester];

        $visitor = self::body($this->call('v1/events.occurrences', ['from' => '2189-06-01', 'to' => '2189-06-03']));
        self::assertFalse($visitor['canSeeInternal']);
        self::assertFalse($visitor['canManage']);
        self::assertSame([['displayName' => 'SoSe 2189', 'startsOn' => '2189-04-01', 'endsOn' => '2189-09-30']], $visitor['semesters'], 'Visitors see which semester the dates belong to.');
        self::assertSame('2189-06-01', $visitor['lastDay'], 'The page ends with the last event the visitor sees.');
        self::assertSame('2189-06-02', self::body($this->call('v1/events.occurrences', ['from' => '2189-06-01', 'to' => '2189-06-03'], $this->token))['lastDay']);
        self::assertSame([[$public['id'], null]], array_map(static fn (array $date): array => [$date['eventId'], $date['obligation']], self::entries($this->call('v1/events.occurrences', ['from' => '2189-06-01', 'to' => '2189-06-03']), 'occurrences')));

        $page = self::body($this->call('v1/events.page', ['slug' => $public['slug']]));
        self::assertSame([$public['id'], null, 'Europe/Berlin'], [$page['eventId'], $page['obligation'], $page['timeZone']]);
        self::assertSame([['2189-06-01', '2189-06-01T17:00:00Z', '2189-06-01T20:00:00Z', false]], array_map(array_values(...), self::entries($this->call('v1/events.page', ['slug' => $public['slug']]), 'nextOccurrences')));
        $hidden = $this->call('v1/events.page', ['slug' => $internal['slug']]);
        $missing = $this->call('v1/events.page', ['slug' => '2189-06-02-gibt-es-nicht']);
        self::assertSame([422, 1], [$hidden->status, self::body($hidden)['code'] ?? null]);
        self::assertSame(self::body($missing), self::body($hidden), 'A hidden event answers like a missing one.');

        $member = self::body($this->call('v1/events.page', ['slug' => $internal['slug']], $this->token));
        self::assertSame(['id' => self::OFFIZIELL, 'displayName' => 'offiziell', 'abbreviation' => 'o'], $member['obligation']);
    }

    public function testFeedsShowWhatTheirAccountMaySee(): void
    {
        $public = self::id($this->call('v1/events.save', self::event(['title' => 'Öffentlicher Vortrag', 'startsAt' => '2189-02-01T19:00:00Z', 'endsAt' => '2189-02-01T21:00:00Z']), $this->token));
        $this->created[] = ['events_event', $public];
        $internal = self::id($this->call('v1/events.save', self::event(['title' => 'Interner Convent', 'isPublic' => false, 'cancelled' => true, 'startsAt' => '2189-02-02T19:00:00Z', 'endsAt' => '2189-02-02T21:00:00Z']), $this->token));
        $this->created[] = ['events_event', $internal];

        $publicFeed = $this->feed('/feeds/events.ics');
        self::assertSame([200, 'text/calendar; charset=utf-8', 'private'], [$publicFeed->status, $publicFeed->header('Content-Type'), $publicFeed->header('Cache-Control')]);
        self::assertStringContainsString('UID:'.$public."\r\n", $publicFeed->body);
        self::assertStringNotContainsString($internal, $publicFeed->body);

        $links = self::body($this->call('v1/events.feed.get', [], $this->token));
        self::assertSame('https://kcms.test/feeds/events.ics', $links['publicFeedUrl']);
        self::assertIsString($links['personalFeedUrl']);
        self::assertSame($links['personalFeedUrl'], self::body($this->call('v1/events.feed.get', [], $this->token))['personalFeedUrl'], 'The address stays visible.');
        $personalPath = (string) parse_url($links['personalFeedUrl'], PHP_URL_PATH);
        $personalFeed = $this->feed($personalPath);
        self::assertSame(200, $personalFeed->status);
        self::assertStringContainsString('UID:'.$internal."\r\n", $personalFeed->body);
        self::assertStringContainsString("SUMMARY:Abgesagt: Interner Convent\r\n", $personalFeed->body);

        $renewed = self::body($this->call('v1/events.feed.renew', [], $this->token));
        self::assertIsString($renewed['personalFeedUrl']);
        self::assertSame(404, $this->feed($personalPath)->status, 'The renewed token replaces the old one at once.');
        self::assertSame(404, $this->feed('/feeds/'.str_repeat('A', 43).'.ics')->status);
        self::assertSame(405, $this->feed('/feeds/events.ics', 'POST')->status);
        self::assertSame(403, $this->kernel()->respondToFeed(new Request('GET', '/feeds/events.ics', ['host' => 'kcms.test'], scheme: 'http'))->status, 'Feeds are only served over HTTPS.');
        self::assertSame(200, $this->kernel()->respondToFeed(new Request('GET', '/feeds/events.ics', ['host' => 'localhost:5173'], scheme: 'http'))->status, 'Local development may use plain HTTP.');
    }

    public function testEveryManagementOperationNeedsASession(): void
    {
        $calls = [
            'v1/events.list' => ['from' => '2189-01-01', 'to' => '2189-02-01', 'search' => null],
            'v1/events.get' => ['id' => self::UNKNOWN],
            'v1/events.save' => self::event([]),
            'v1/events.delete' => ['id' => self::UNKNOWN],
            'v1/events.duplicate' => ['id' => self::UNKNOWN],
            'v1/events.skips.set' => ['eventId' => self::UNKNOWN, 'date' => '2189-01-01', 'skipped' => true],
            'v1/events.cancellations.set' => ['eventId' => self::UNKNOWN, 'date' => '2189-01-01', 'cancelled' => true],
            'v1/events.obligations.list' => [],
            'v1/events.obligations.save' => ['id' => null, 'displayName' => 'x', 'abbreviation' => 'x'],
            'v1/events.obligations.reorder' => ['ids' => [self::UNKNOWN]],
            'v1/events.obligations.delete' => ['id' => self::UNKNOWN],
            'v1/events.feed.get' => [],
            'v1/events.feed.renew' => [],
        ];

        foreach ($calls as $operation => $body) {
            self::assertSame(401, $this->call($operation, $body)->status, $operation);
        }
    }

    /**
     * An event input of a Weihnachtskneipe with the changes.
     *
     * @param array<string, mixed> $changes
     *
     * @return array<string, mixed>
     */
    private static function event(array $changes): array
    {
        return $changes + [
            'id' => null,
            'title' => 'Weihnachtskneipe',
            'description' => '',
            'locationName' => 'Kneipsaal',
            'address' => '',
            'dressCode' => 'Vollwichs',
            'startsAt' => '2189-01-16T19:15:00Z',
            'endsAt' => '2189-01-16T23:00:00Z',
            'allDay' => false,
            'isPublic' => true,
            'obligationId' => self::OFFIZIELL,
            'cancelled' => false,
            'recurrence' => null,
        ];
    }

    private function feed(string $path, string $method = 'GET'): Response
    {
        return $this->kernel()->respondToFeed(new Request($method, $path, ['host' => 'kcms.test']));
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));

        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;

        return $kernel;
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);

        return is_array($body) ? $body : [];
    }

    /**
     * @return list<array<mixed>>
     */
    private static function entries(Response $response, string $key): array
    {
        $entries = self::body($response)[$key] ?? null;
        self::assertIsArray($entries);

        return array_values(array_filter($entries, is_array(...)));
    }

    private static function id(Response $response): string
    {
        $body = self::body($response);
        $id = $body['id'] ?? null;

        return is_string($id) ? $id : throw new \UnexpectedValueException('The response has no ID: '.$response->body);
    }
}
