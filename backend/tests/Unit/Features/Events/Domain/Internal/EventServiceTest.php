<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Events\Domain\Internal;

use Kcms\Features\Events\Domain\Internal\EventService;
use Kcms\Features\Events\Domain\Internal\SaveEventFailure;
use Kcms\Features\Events\Domain\Internal\SetDateCancelledFailure;
use Kcms\Features\Events\Domain\Internal\SetSkippedFailure;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\EventDraft;
use Kcms\Features\Events\Domain\Model\Frequency;
use Kcms\Features\Events\Domain\Model\Occurrence;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Kcms\Tests\Unit\Features\Events\Fakes\InMemoryEventStore;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * Saving events (PRD 007, ADR 038): what is refused, the slug, the
 * sequence, cancellation, and skipped dates.
 *
 * @internal
 *
 * @coversNothing
 */
final class EventServiceTest extends TestCase
{
    private InMemoryEventStore $store;

    private FrozenClock $clock;

    private EventService $events;

    protected function setUp(): void
    {
        $this->store = new InMemoryEventStore();
        $this->clock = new FrozenClock();
        $this->events = new EventService($this->store, $this->clock, new NullLogger());
    }

    public function testInvalidEventsAreRefused(): void
    {
        self::assertSame(SaveEventFailure::TitleMissing, $this->events->saveEvent(self::draft(title: '  ')));
        self::assertSame(SaveEventFailure::EndsBeforeStart, $this->events->saveEvent(self::draft(endsAt: '2027-01-16 18:00:00')));
        self::assertSame(SaveEventFailure::EndsBeforeStart, $this->events->saveEvent(self::draft(endsAt: '2027-01-16 19:15:00')), 'A timed event lasts.');
        self::assertSame(SaveEventFailure::UnknownObligation, $this->events->saveEvent(self::draft(obligationId: 'o-unknown')));
        self::assertSame(SaveEventFailure::InvalidRecurrence, $this->events->saveEvent(self::draft(recurrence: new Recurrence(Frequency::Weekly, 1, '2027-01-15'))));
        self::assertSame(SaveEventFailure::UnknownEvent, $this->events->saveEvent(self::draft(id: 'e-unknown')));
        self::assertSame([], $this->store->events);
    }

    public function testAnAllDayEventTakesTheDaysInTheInstanceTimeZone(): void
    {
        // 23:30 UTC on the 13th is already the 14th in Berlin.
        $event = $this->saved(self::draft(startsAt: '2027-05-13 23:30:00', endsAt: '2027-05-14 21:30:00', allDay: true));

        self::assertSame(['2027-05-14 00:00:00', '2027-05-14 00:00:00'], [$event->startsAt->format('Y-m-d H:i:s'), $event->endsAt->format('Y-m-d H:i:s')]);
        self::assertSame('2027-05-14-weihnachtskneipe', $event->slug);
    }

    public function testTheSlugIsGeneratedOnceAndUnique(): void
    {
        $first = $this->saved(self::draft());
        $second = $this->saved(self::draft());
        $renamed = $this->saved(self::draft(id: $first->id, title: 'Silvesterkneipe'));

        self::assertSame('2027-01-16-weihnachtskneipe', $first->slug, 'The day is the one in Berlin.');
        self::assertSame('2027-01-16-weihnachtskneipe-2', $second->slug);
        self::assertSame($first->slug, $renamed->slug);
    }

    public function testEveryChangeIncrementsTheSequenceAndCancellingKeepsItsTime(): void
    {
        $created = $this->saved(self::draft());
        $cancelled = $this->saved(self::draft(id: $created->id, cancelled: true));
        $this->clock->advance(3600);
        $stillCancelled = $this->saved(self::draft(id: $created->id, cancelled: true));
        $back = $this->saved(self::draft(id: $created->id));

        self::assertSame([0, 1, 2, 3], [$created->sequence, $cancelled->sequence, $stillCancelled->sequence, $back->sequence]);
        self::assertEquals($cancelled->cancelledAt, $stillCancelled->cancelledAt);
        self::assertNull($back->cancelledAt);
    }

    public function testDatesOfASeriesAreSkippedOnlyWithinIt(): void
    {
        $single = $this->saved(self::draft());
        $series = $this->saved(self::draft(recurrence: new Recurrence(Frequency::Weekly, 1, '2027-02-27')));

        self::assertSame(SetSkippedFailure::NotRepeating, $this->events->setSkipped($single->id, '2027-01-23', true));
        self::assertSame(SetSkippedFailure::OutsideSeries, $this->events->setSkipped($series->id, '2027-03-06', true));
        self::assertInstanceOf(Event::class, $this->events->setSkipped($series->id, '2027-01-30', true));
        $skipped = $this->events->setSkipped($series->id, '2027-01-23', true);
        self::assertInstanceOf(Event::class, $skipped);
        self::assertSame(['2027-01-23', '2027-01-30'], $skipped->skippedDates);
        self::assertSame(2, $skipped->sequence);

        $shortened = $this->saved(self::draft(id: $series->id, recurrence: new Recurrence(Frequency::Weekly, 1, '2027-01-25')));
        self::assertSame(['2027-01-23'], $shortened->skippedDates, 'Dates after the new end no longer apply.');
    }

    public function testADateIsEitherSkippedOrCancelled(): void
    {
        $single = $this->saved(self::draft());
        $series = $this->saved(self::draft(recurrence: new Recurrence(Frequency::Weekly, 1, '2027-02-27')));

        self::assertSame(SetDateCancelledFailure::NotRepeating, $this->events->setDateCancelled($single->id, '2027-01-23', true));
        self::assertSame(SetDateCancelledFailure::OutsideSeries, $this->events->setDateCancelled($series->id, '2027-01-09', true));
        self::assertInstanceOf(Event::class, $this->events->setSkipped($series->id, '2027-01-23', true));
        $cancelled = $this->events->setDateCancelled($series->id, '2027-01-23', true);
        self::assertInstanceOf(Event::class, $cancelled);
        self::assertSame([[], ['2027-01-23']], [$cancelled->skippedDates, $cancelled->cancelledDates]);
        self::assertNull($cancelled->cancelledAt, 'Only the date is cancelled.');

        $skipped = $this->events->setSkipped($series->id, '2027-01-23', true);
        self::assertInstanceOf(Event::class, $skipped);
        self::assertSame([['2027-01-23'], []], [$skipped->skippedDates, $skipped->cancelledDates]);

        self::assertInstanceOf(Event::class, $this->events->setDateCancelled($series->id, '2027-02-20', true));
        $shortened = $this->saved(self::draft(id: $series->id, recurrence: new Recurrence(Frequency::Weekly, 1, '2027-02-13')));
        self::assertSame([], $shortened->cancelledDates, 'Dates after the new end no longer apply.');
    }

    public function testADuplicateIsANewEventWithItsOwnSlug(): void
    {
        $original = $this->saved(self::draft(cancelled: true, recurrence: new Recurrence(Frequency::Weekly, 1, '2027-02-27')));
        self::assertInstanceOf(Event::class, $this->events->setSkipped($original->id, '2027-01-23', true));

        $copy = $this->events->duplicateEvent($original->id);

        self::assertInstanceOf(Event::class, $copy);
        self::assertNotSame($original->id, $copy->id);
        self::assertSame('2027-01-16-weihnachtskneipe-2', $copy->slug);
        self::assertSame([null, [], 0], [$copy->cancelledAt, $copy->skippedDates, $copy->sequence]);
    }

    public function testTheNextDatesStartToday(): void
    {
        // The clock stands at 2026-12-21 12:00 UTC.
        $series = $this->saved(self::draft(startsAt: '2026-12-07 19:00:00', endsAt: '2026-12-07 22:00:00', recurrence: new Recurrence(Frequency::Weekly, 1, '2027-03-01')));
        self::assertInstanceOf(Event::class, $this->events->setSkipped($series->id, '2026-12-28', true));
        $skipped = $this->events->eventBySlug($series->slug);
        self::assertInstanceOf(Event::class, $skipped);

        $next = $this->events->upcoming($skipped, 3);

        self::assertIsArray($next);
        self::assertSame(['2026-12-21', '2027-01-04', '2027-01-11'], array_map(static fn (Occurrence $date): string => $date->startsAt->format('Y-m-d'), $next));
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $this->store->unavailable = true;

        self::assertSame(SaveEventFailure::DatabaseFailed, $this->events->saveEvent(self::draft()));
        self::assertSame(SetSkippedFailure::DatabaseFailed, $this->events->setSkipped('e-1', '2027-01-23', true));
    }

    private function saved(EventDraft $draft): Event
    {
        $event = $this->events->saveEvent($draft);
        self::assertInstanceOf(Event::class, $event);

        return $event;
    }

    private static function draft(
        ?string $id = null,
        string $title = 'Weihnachtskneipe',
        string $startsAt = '2027-01-16 19:15:00',
        string $endsAt = '2027-01-16 23:00:00',
        bool $allDay = false,
        string $obligationId = 'o-1',
        bool $cancelled = false,
        ?Recurrence $recurrence = null,
    ): EventDraft {
        $utc = new \DateTimeZone('UTC');

        return new EventDraft($id, $title, '', 'Kneipsaal', '', '', new \DateTimeImmutable($startsAt, $utc), new \DateTimeImmutable($endsAt, $utc), $allDay, true, $obligationId, $cancelled, $recurrence);
    }
}
