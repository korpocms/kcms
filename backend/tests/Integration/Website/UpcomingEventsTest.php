<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\App\Workflows\WebsiteUpcomingEvents;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Events\DataAccess\SqlEventStore;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\Frequency;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Kcms\Features\Events\Domain\PublicApi\EventsFacade;
use Kcms\Features\Website\Domain\Extensions\UpcomingEvent;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\NoSemesters;
use Psr\Log\NullLogger;

/**
 * The events block with the Events feature behind it (ADR 023): which
 * dates it shows, and to whom. The adapter runs in the year 2189, where
 * only tests put events; the pages run at the current time.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpcomingEventsTest extends WebsiteTestCase
{
    private const string OFFIZIELL = '0b11a700-0000-4000-8000-000000000002';

    protected function setUp(): void
    {
        parent::setUp();
        $this->removeLeftoverTestRows();
        $this->deleteEvents();
    }

    protected function tearDown(): void
    {
        $this->deleteEvents();
        parent::tearDown();
    }

    public function testOnlyDatesThatAreNotOverAreShown(): void
    {
        $this->storeEvent('Vorbei', '2189-01-16 17:00', '2189-01-16 19:00');
        $this->storeEvent('Gestern', '2189-01-15 00:00', '2189-01-15 00:00', isAllDay: true);
        $this->storeEvent('Seit Tagen', '2189-01-14 10:00', '2189-01-18 10:00');
        $this->storeEvent('Heute ganztägig', '2189-01-16 00:00', '2189-01-16 00:00', isAllDay: true);
        $this->storeEvent('Läuft', '2189-01-16 18:00', '2189-01-16 22:00');
        $this->storeEvent('Im Sommer', '2189-07-01 18:00', '2189-07-01 22:00');

        self::assertSame(['Seit Tagen', 'Heute ganztägig', 'Läuft', 'Im Sommer'], $this->titles(10));
        self::assertSame(['Seit Tagen', 'Heute ganztägig'], $this->titles(2));
    }

    public function testEveryDateOfASeriesCounts(): void
    {
        $this->storeEvent(
            'Stammtisch',
            '2189-01-10 19:00',
            '2189-01-10 22:00',
            recurrence: new Recurrence(Frequency::Weekly, 1, '2189-02-21'),
            skippedDates: ['2189-01-24'],
            cancelledDates: ['2189-01-31'],
        );

        self::assertSame(
            [['2189-01-17', false], ['2189-01-31', true], ['2189-02-07', false]],
            array_map(static fn (UpcomingEvent $event): array => [$event->startsAt->format('Y-m-d'), $event->isCancelled], $this->next(3, ['events.view'])),
        );
    }

    public function testInternalEventsNeedTheirPermission(): void
    {
        $this->storeEvent('Kneipe', '2189-01-17 19:00', '2189-01-17 22:00');
        $this->storeEvent('Convent', '2189-01-18 19:00', '2189-01-18 22:00', isPublic: false);

        self::assertSame([], $this->titles(5, []));
        self::assertSame(['Kneipe'], $this->titles(5, ['events.view']));
        self::assertSame(['Kneipe', 'Convent'], $this->titles(5, ['events.view', 'events.internal.view']));
    }

    public function testAPageShowsInternalEventsOnlyToMembersAndNeverToSharedCaches(): void
    {
        $soon = new \DateTimeImmutable('+1 hour', new \DateTimeZone('UTC'));
        $this->storeEvent('Öffentliche Probe', $soon->format('Y-m-d H:i'), $soon->modify('+2 hours')->format('Y-m-d H:i'));
        $this->storeEvent('Interne Probe', $soon->format('Y-m-d H:i'), $soon->modify('+2 hours')->format('Y-m-d H:i'), isPublic: false);
        $page = $this->storePage('termine', [new Block('b1', 'core/events/v1', ['count' => 20])]);
        self::assertNull($this->store->selectHomepage($page));
        $path = '/'.self::SLUG_PREFIX.'termine';
        $member = ['cookie' => $this->logInAdministrator()];

        $visitor = $this->get('/');
        self::assertSame([200, 'private, no-cache'], [$visitor->status, $visitor->header('Cache-Control')]);
        self::assertStringContainsString('Öffentliche Probe', $visitor->body);
        self::assertStringNotContainsString('Interne Probe', $visitor->body);

        $shown = $this->get('/', $member);
        self::assertSame([200, 'private, no-cache'], [$shown->status, $shown->header('Cache-Control')]);
        self::assertStringContainsString('Interne Probe', $shown->body);

        $preview = $this->get($path, $member, 'view=preview');
        self::assertSame([200, 'private, no-store'], [$preview->status, $preview->header('Cache-Control')]);
        self::assertStringContainsString('Interne Probe', $preview->body);
    }

    /**
     * @param list<string> $skippedDates
     * @param list<string> $cancelledDates
     */
    private function storeEvent(
        string $title,
        string $startsAt,
        string $endsAt,
        bool $isAllDay = false,
        bool $isPublic = true,
        ?Recurrence $recurrence = null,
        array $skippedDates = [],
        array $cancelledDates = [],
    ): void {
        $utc = new \DateTimeZone('UTC');
        $created = new \DateTimeImmutable('2026-12-29 12:00:00', $utc);
        $id = self::uuid();
        self::assertNull(new SqlEventStore($this->persistence, new NullLogger())->saveEvent(new Event(
            $id,
            $title,
            '',
            '',
            '',
            '',
            new \DateTimeImmutable($startsAt, $utc),
            new \DateTimeImmutable($endsAt, $utc),
            $isAllDay,
            $isPublic,
            self::OFFIZIELL,
            self::SLUG_PREFIX.$id,
            null,
            $recurrence,
            $skippedDates,
            $cancelledDates,
            0,
            $created,
            $created,
        )));
    }

    /**
     * @param list<string> $permissions
     *
     * @return list<string>
     */
    private function titles(int $count, array $permissions = ['events.view']): array
    {
        return array_map(static fn (UpcomingEvent $event): string => $event->title, $this->next($count, $permissions));
    }

    /**
     * The next dates on 16 January 2189 at 20:30 in Berlin.
     *
     * @param list<string> $permissions
     *
     * @return list<UpcomingEvent>
     */
    private function next(int $count, array $permissions): array
    {
        $clock = new FrozenClock(new \DateTimeImmutable('2189-01-16 19:30:00', new \DateTimeZone('UTC')));
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('member'), $permissions));
        $events = new WebsiteUpcomingEvents(new EventsFacade($this->persistence, $clock, $security, new NullLogger(), new NoSemesters()), $clock, new NullLogger())->next($count);
        self::assertIsList($events);

        return $events;
    }

    private function deleteEvents(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM events_event WHERE slug LIKE ?', [self::SLUG_PREFIX.'%']);
    }
}
