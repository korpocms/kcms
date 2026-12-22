<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\EventDraft;
use Kcms\Features\Events\Domain\Model\Occurrence;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Kcms\Features\Events\Domain\Ports\DeleteEventFailure as StoreDeleteEventFailure;
use Kcms\Features\Events\Domain\Ports\EventsFailure as StoreEventsFailure;
use Kcms\Features\Events\Domain\Ports\EventStore;
use Kcms\Features\Events\Domain\Ports\FindEventBySlugFailure;
use Kcms\Features\Events\Domain\Ports\FindEventFailure;
use Kcms\Features\Events\Domain\Ports\FindObligationFailure;
use Kcms\Features\Events\Domain\Ports\SaveEventFailure as StoreSaveEventFailure;
use Kcms\Features\Events\Domain\Ports\SlugTakenFailure;
use Psr\Log\LoggerInterface;

/**
 * Events and their repetitions (PRD 007, ADR 038). Every change
 * increments the sequence, so subscribed calendars replace their copy.
 */
final readonly class EventService
{
    public function __construct(
        private EventStore $store,
        private Clock $clock,
        private LoggerInterface $logger,
    ) {}

    /**
     * Every event, ordered by start.
     *
     * @return AllEventsFailure|list<Event>
     */
    #[\NoDiscard]
    public function allEvents(): AllEventsFailure|array
    {
        $events = $this->store->events(null, null, []);

        return $events instanceof StoreEventsFailure ? AllEventsFailure::DatabaseFailed : $events;
    }

    /**
     * The events whose first day in the instance's time zone lies from the
     * first day to before the last, or those a search finds among all.
     *
     * @param string $from the first day, in the form YYYY-MM-DD
     * @param string $to   the day after the last day, in the form YYYY-MM-DD
     *
     * @return EventsFailure|list<Event> ordered by start
     */
    #[\NoDiscard]
    public function events(string $from, string $to, string $search): array|EventsFailure
    {
        $words = preg_split('/\s+/u', trim($search), -1, PREG_SPLIT_NO_EMPTY) ?: [];
        $events = [] === $words ? $this->store->events(Calendar::startOfDay($from), Calendar::startOfDay($to), []) : $this->store->events(null, null, $words);
        if ($events instanceof StoreEventsFailure) {
            return EventsFailure::DatabaseFailed;
        }

        // The store selects every event that reaches into the range; only
        // those that start in it count.
        return [] !== $words ? $events : array_values(array_filter($events, static fn (Event $event): bool => Calendar::firstDay($event) >= $from && Calendar::firstDay($event) < $to));
    }

    #[\NoDiscard]
    public function event(string $id): Event|EventFailure
    {
        $event = $this->store->findEvent($id);
        if ($event instanceof FindEventFailure) {
            return match ($event) {
                FindEventFailure::NotFound => EventFailure::UnknownEvent,
                FindEventFailure::DatabaseFailed => EventFailure::DatabaseFailed,
            };
        }

        return $event;
    }

    #[\NoDiscard]
    public function eventBySlug(string $slug): Event|EventBySlugFailure
    {
        $event = $this->store->findEventBySlug($slug);
        if ($event instanceof FindEventBySlugFailure) {
            return match ($event) {
                FindEventBySlugFailure::NotFound => EventBySlugFailure::UnknownEvent,
                FindEventBySlugFailure::DatabaseFailed => EventBySlugFailure::DatabaseFailed,
            };
        }

        return $event;
    }

    /**
     * Creates the event when the draft has no ID, otherwise changes it. The
     * slug is generated once, on creation.
     */
    #[\NoDiscard]
    public function saveEvent(EventDraft $draft): Event|SaveEventFailure
    {
        $existing = null;
        if (null !== $draft->id) {
            $existing = $this->event($draft->id);
            if ($existing instanceof EventFailure) {
                return match ($existing) {
                    EventFailure::UnknownEvent => SaveEventFailure::UnknownEvent,
                    EventFailure::DatabaseFailed => SaveEventFailure::DatabaseFailed,
                };
            }
        }
        $title = trim($draft->title);
        if ('' === $title) {
            return SaveEventFailure::TitleMissing;
        }
        [$startsAt, $endsAt] = $draft->allDay
            ? [Calendar::day(Calendar::dayOf($draft->startsAt), new \DateTimeZone('UTC')), Calendar::day(Calendar::dayOf($draft->endsAt), new \DateTimeZone('UTC'))]
            : [$draft->startsAt->setTimezone(new \DateTimeZone('UTC')), $draft->endsAt->setTimezone(new \DateTimeZone('UTC'))];
        if ($endsAt < $startsAt || (!$draft->allDay && $endsAt == $startsAt)) {
            return SaveEventFailure::EndsBeforeStart;
        }
        $firstDay = $startsAt->setTimezone($draft->allDay ? new \DateTimeZone('UTC') : InstanceTimeZone::zone())->format('Y-m-d');
        if (null !== $draft->recurrence && $draft->recurrence->until < $firstDay) {
            return SaveEventFailure::InvalidRecurrence;
        }
        $obligation = $this->store->findObligation($draft->obligationId);
        if ($obligation instanceof FindObligationFailure) {
            return match ($obligation) {
                FindObligationFailure::NotFound => SaveEventFailure::UnknownObligation,
                FindObligationFailure::DatabaseFailed => SaveEventFailure::DatabaseFailed,
            };
        }
        $now = $this->clock->now();
        $id = $existing->id ?? Uuid::generate();
        if ($id instanceof GenerateUuidFailure) {
            return SaveEventFailure::RandomnessFailed;
        }
        $slug = $existing->slug ?? $this->freeSlug(Slug::of($firstDay, $title));
        if ($slug instanceof SlugTakenFailure) {
            return SaveEventFailure::DatabaseFailed;
        }
        $event = new Event(
            $id,
            $title,
            trim($draft->description),
            trim($draft->locationName),
            trim($draft->address),
            trim($draft->dressCode),
            $startsAt,
            $endsAt,
            $draft->allDay,
            $draft->isPublic,
            $draft->obligationId,
            $slug,
            $draft->cancelled ? ($existing->cancelledAt ?? $now) : null,
            $draft->recurrence,
            // Skipped and cancelled dates outside the changed series no longer apply.
            self::datesWithin($existing->skippedDates ?? [], $firstDay, $draft->recurrence),
            self::datesWithin($existing->cancelledDates ?? [], $firstDay, $draft->recurrence),
            null === $existing ? 0 : $existing->sequence + 1,
            $existing->createdAt ?? $now,
            $now,
        );

        return $this->store->saveEvent($event) instanceof StoreSaveEventFailure ? SaveEventFailure::DatabaseFailed : $event;
    }

    #[\NoDiscard]
    public function deleteEvent(string $id): ?DeleteEventFailure
    {
        $event = $this->event($id);
        if ($event instanceof EventFailure) {
            return match ($event) {
                EventFailure::UnknownEvent => DeleteEventFailure::UnknownEvent,
                EventFailure::DatabaseFailed => DeleteEventFailure::DatabaseFailed,
            };
        }

        return $this->store->deleteEvent($id) instanceof StoreDeleteEventFailure ? DeleteEventFailure::DatabaseFailed : null;
    }

    /**
     * A copy of the event with its own ID and slug, neither cancelled nor
     * skipping or cancelling dates.
     */
    #[\NoDiscard]
    public function duplicateEvent(string $id): DuplicateEventFailure|Event
    {
        $original = $this->event($id);
        if ($original instanceof EventFailure) {
            return match ($original) {
                EventFailure::UnknownEvent => DuplicateEventFailure::UnknownEvent,
                EventFailure::DatabaseFailed => DuplicateEventFailure::DatabaseFailed,
            };
        }
        $copyId = Uuid::generate();
        if ($copyId instanceof GenerateUuidFailure) {
            return DuplicateEventFailure::RandomnessFailed;
        }
        $slug = $this->freeSlug(Slug::of(Calendar::firstDay($original), $original->title));
        if ($slug instanceof SlugTakenFailure) {
            return DuplicateEventFailure::DatabaseFailed;
        }
        $now = $this->clock->now();
        $copy = new Event(
            $copyId,
            $original->title,
            $original->description,
            $original->locationName,
            $original->address,
            $original->dressCode,
            $original->startsAt,
            $original->endsAt,
            $original->allDay,
            $original->isPublic,
            $original->obligationId,
            $slug,
            null,
            $original->recurrence,
            [],
            [],
            0,
            $now,
            $now,
        );

        return $this->store->saveEvent($copy) instanceof StoreSaveEventFailure ? DuplicateEventFailure::DatabaseFailed : $copy;
    }

    /**
     * Skips a date of a series, or takes that back. Skipping a cancelled
     * date takes back its cancellation.
     *
     * @param string $date the day in the instance's time zone, in the form YYYY-MM-DD
     */
    #[\NoDiscard]
    public function setSkipped(string $id, string $date, bool $skipped): Event|SetSkippedFailure
    {
        $event = $this->event($id);
        if ($event instanceof EventFailure) {
            return match ($event) {
                EventFailure::UnknownEvent => SetSkippedFailure::UnknownEvent,
                EventFailure::DatabaseFailed => SetSkippedFailure::DatabaseFailed,
            };
        }
        if (null === $event->recurrence) {
            return SetSkippedFailure::NotRepeating;
        }
        if ($date < Calendar::firstDay($event) || $date > $event->recurrence->until) {
            return SetSkippedFailure::OutsideSeries;
        }
        $changed = $this->marked($event, $date, $skipped ? DateMark::Skipped : null);

        return $this->store->saveEvent($changed) instanceof StoreSaveEventFailure ? SetSkippedFailure::DatabaseFailed : $changed;
    }

    /**
     * Cancels a date of a series, or takes that back. Cancelling a skipped
     * date takes back its skip.
     *
     * @param string $date the day in the instance's time zone, in the form YYYY-MM-DD
     */
    #[\NoDiscard]
    public function setDateCancelled(string $id, string $date, bool $cancelled): Event|SetDateCancelledFailure
    {
        $event = $this->event($id);
        if ($event instanceof EventFailure) {
            return match ($event) {
                EventFailure::UnknownEvent => SetDateCancelledFailure::UnknownEvent,
                EventFailure::DatabaseFailed => SetDateCancelledFailure::DatabaseFailed,
            };
        }
        if (null === $event->recurrence) {
            return SetDateCancelledFailure::NotRepeating;
        }
        if ($date < Calendar::firstDay($event) || $date > $event->recurrence->until) {
            return SetDateCancelledFailure::OutsideSeries;
        }
        $changed = $this->marked($event, $date, $cancelled ? DateMark::Cancelled : null);

        return $this->store->saveEvent($changed) instanceof StoreSaveEventFailure ? SetDateCancelledFailure::DatabaseFailed : $changed;
    }

    /**
     * The dates of every event in the range, in order of their start.
     *
     * @return list<Occurrence>|OccurrencesFailure
     */
    #[\NoDiscard]
    public function occurrences(\DateTimeImmutable $from, \DateTimeImmutable $to): array|OccurrencesFailure
    {
        $events = $this->store->events($from, $to, []);
        if ($events instanceof StoreEventsFailure) {
            return OccurrencesFailure::DatabaseFailed;
        }
        $occurrences = [];
        foreach ($events as $event) {
            $dates = Calendar::dates($event, $from, $to);
            if ($dates instanceof DatesFailure) {
                $this->logger->error('Event dates not expanded', ['failure' => $dates, 'event' => $event->id]);

                return OccurrencesFailure::TooManyOccurrences;
            }
            $occurrences = [...$occurrences, ...$dates];
        }
        usort($occurrences, static fn (Occurrence $a, Occurrence $b): int => $a->startsAt <=> $b->startsAt);

        return $occurrences;
    }

    /**
     * The next dates of the event that end after the start of today in the
     * instance's time zone, at most the limit.
     *
     * @return list<Occurrence>|UpcomingFailure
     */
    #[\NoDiscard]
    public function upcoming(Event $event, int $limit): array|UpcomingFailure
    {
        $today = Calendar::startOfDay(Calendar::dayOf($this->clock->now()));
        $last = null === $event->recurrence ? $event->endsAt : Calendar::startOfDay($event->recurrence->until);
        $dates = Calendar::dates($event, $today, Calendar::plusDays(max($last, $today), 2), $limit);
        if ($dates instanceof DatesFailure) {
            $this->logger->error('Event dates not expanded', ['failure' => $dates, 'event' => $event->id]);

            return UpcomingFailure::TooManyOccurrences;
        }

        return $dates;
    }

    /**
     * The slug, or the first numbered form of it that no event has.
     */
    #[\NoDiscard]
    private function freeSlug(string $slug): SlugTakenFailure|string
    {
        $candidate = $slug;
        for ($number = 2; true; ++$number) {
            $taken = $this->store->slugTaken($candidate);
            if ($taken instanceof SlugTakenFailure || !$taken) {
                return $taken instanceof SlugTakenFailure ? $taken : $candidate;
            }
            $candidate = Slug::numbered($slug, $number);
        }
    }

    /**
     * The series with the date marked as skipped or cancelled, or as
     * neither, as a new version.
     */
    private function marked(Event $event, string $date, ?DateMark $mark): Event
    {
        return new Event(
            $event->id,
            $event->title,
            $event->description,
            $event->locationName,
            $event->address,
            $event->dressCode,
            $event->startsAt,
            $event->endsAt,
            $event->allDay,
            $event->isPublic,
            $event->obligationId,
            $event->slug,
            $event->cancelledAt,
            $event->recurrence,
            self::withDate($event->skippedDates, $date, DateMark::Skipped === $mark),
            self::withDate($event->cancelledDates, $date, DateMark::Cancelled === $mark),
            $event->sequence + 1,
            $event->createdAt,
            $this->clock->now(),
        );
    }

    /**
     * The ascending days with the day added or removed.
     *
     * @param list<string> $dates
     *
     * @return list<string>
     */
    private static function withDate(array $dates, string $date, bool $included): array
    {
        $dates = array_values(array_diff($dates, [$date]));
        if ($included) {
            $dates[] = $date;
            sort($dates);
        }

        return $dates;
    }

    /**
     * The days that fall within the series, none for a single event.
     *
     * @param list<string> $dates
     *
     * @return list<string>
     */
    private static function datesWithin(array $dates, string $firstDay, ?Recurrence $recurrence): array
    {
        if (null === $recurrence) {
            return [];
        }

        return array_values(array_filter($dates, static fn (string $date): bool => $date >= $firstDay && $date <= $recurrence->until));
    }
}
