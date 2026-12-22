<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Events\Domain\Extensions\CalendarSemester;
use Kcms\Features\Events\Domain\Extensions\SemesterCalendar;
use Kcms\Features\Events\Domain\Extensions\SemestersDenied as CalendarSemestersDenied;
use Kcms\Features\Events\Domain\Extensions\SemestersFailure as CalendarSemestersFailure;
use Kcms\Features\Events\Domain\Extensions\SemestersUnavailable as CalendarSemestersUnavailable;
use Kcms\Features\Events\Domain\Internal\Assembly\EventsAssembly;
use Kcms\Features\Events\Domain\Internal\Calendar;
use Kcms\Features\Events\Domain\Internal\DeleteEventFailure as ServiceDeleteEventFailure;
use Kcms\Features\Events\Domain\Internal\DeleteObligationFailure as ServiceDeleteObligationFailure;
use Kcms\Features\Events\Domain\Internal\DuplicateEventFailure as ServiceDuplicateEventFailure;
use Kcms\Features\Events\Domain\Internal\EventFailure as ServiceEventFailure;
use Kcms\Features\Events\Domain\Internal\EventsFailure as ServiceEventsFailure;
use Kcms\Features\Events\Domain\Internal\FeedAccountFailure as ServiceFeedAccountFailure;
use Kcms\Features\Events\Domain\Internal\FeedFailure as ServiceFeedFailure;
use Kcms\Features\Events\Domain\Internal\ObligationsFailure as ServiceObligationsFailure;
use Kcms\Features\Events\Domain\Internal\OccurrencesFailure as ServiceOccurrencesFailure;
use Kcms\Features\Events\Domain\Internal\OpenFeedFailure;
use Kcms\Features\Events\Domain\Internal\RenewFeedFailure;
use Kcms\Features\Events\Domain\Internal\ReorderObligationsFailure as ServiceReorderObligationsFailure;
use Kcms\Features\Events\Domain\Internal\SaveEventFailure as ServiceSaveEventFailure;
use Kcms\Features\Events\Domain\Internal\SaveObligationFailure as ServiceSaveObligationFailure;
use Kcms\Features\Events\Domain\Internal\SetSkippedFailure as ServiceSetSkippedFailure;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\EventDraft;
use Kcms\Features\Events\Domain\Model\FeedAccess;
use Kcms\Features\Events\Domain\Model\Frequency;
use Kcms\Features\Events\Domain\Model\Obligation;
use Kcms\Features\Events\Domain\Model\Occurrence;
use Kcms\Features\Events\Domain\Model\Recurrence;
use Psr\Log\LoggerInterface;

/**
 * Events, their Verbindlichkeiten, and the calendar feeds (PRD 007,
 * ADR 038). Managing needs events.manage, reading in the management area
 * events.view.
 *
 * Who sees which event is decided in one place, seesInternal(): public
 * events everyone, internal ones only a principal with events.view. The
 * feeds and the dates for the website follow it for the principal of the
 * request, which App/Composition sets.
 */
final class EventsFacade
{
    private ?EventsAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly SemesterCalendar $semesters,
    ) {}

    /**
     * The events that overlap the semester, or every event without one, by
     * start. A search covers every semester; each of its words must occur
     * in the title, location name, address, description, or dress code.
     *
     * @return EventsFailure|list<EventView>
     */
    #[\NoDiscard]
    public function events(?string $semesterId, ?string $search): array|EventsFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new EventsDenied($denied->principalIsAnonymous);
        }
        [$from, $to] = [null, null];
        if (null !== $semesterId && '' === trim($search ?? '')) {
            $semesters = $this->semesters->semesters();
            if ($semesters instanceof CalendarSemestersFailure) {
                return match (true) {
                    $semesters instanceof CalendarSemestersDenied => new EventsDenied($semesters->principalIsAnonymous),
                    $semesters instanceof CalendarSemestersUnavailable => EventsRefused::SemestersUnavailable,
                };
            }
            $semester = array_find($semesters, static fn (CalendarSemester $semester): bool => $semester->id === $semesterId);
            if (null === $semester) {
                return EventsRefused::UnknownSemester;
            }
            $from = Calendar::startOfDay($semester->startsOn);
            $to = Calendar::plusDays(Calendar::startOfDay($semester->endsOn), 1);
        }
        $events = $this->assembly()->events()->events($from, $to, $search ?? '');
        if ($events instanceof ServiceEventsFailure) {
            return EventsRefused::DatabaseFailed;
        }
        $views = $this->views($events);

        return null === $views ? EventsRefused::DatabaseFailed : $views;
    }

    #[\NoDiscard]
    public function event(string $id): EventFailure|EventView
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new EventDenied($denied->principalIsAnonymous);
        }
        $event = $this->assembly()->events()->event($id);
        if ($event instanceof ServiceEventFailure) {
            return match ($event) {
                ServiceEventFailure::UnknownEvent => EventRefused::UnknownEvent,
                ServiceEventFailure::DatabaseFailed => EventRefused::DatabaseFailed,
            };
        }

        return $this->views([$event])[0] ?? EventRefused::DatabaseFailed;
    }

    /**
     * Creates the event when the input has no ID, otherwise changes it, or
     * the whole series. The slug is generated on creation and kept.
     */
    #[\NoDiscard]
    public function saveEvent(EventInput $input): EventView|SaveEventFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new SaveEventDenied($denied->principalIsAnonymous);
        }
        $recurrence = null;
        if (null !== $input->recurrence) {
            $frequency = Frequency::tryFrom($input->recurrence->frequency);
            if (null === $frequency || $input->recurrence->interval < 1) {
                return SaveEventRefused::InvalidRecurrence;
            }
            $recurrence = new Recurrence($frequency, $input->recurrence->interval, $input->recurrence->until);
        }
        $event = $this->assembly()->events()->saveEvent(new EventDraft(
            $input->id,
            $input->title,
            $input->description,
            $input->locationName,
            $input->address,
            $input->dressCode,
            $input->startsAt,
            $input->endsAt,
            $input->allDay,
            $input->isPublic,
            $input->obligationId,
            $input->cancelled,
            $recurrence,
        ));
        if ($event instanceof ServiceSaveEventFailure) {
            return match ($event) {
                ServiceSaveEventFailure::UnknownEvent => SaveEventRefused::UnknownEvent,
                ServiceSaveEventFailure::TitleMissing => SaveEventRefused::TitleMissing,
                ServiceSaveEventFailure::EndsBeforeStart => SaveEventRefused::EndsBeforeStart,
                ServiceSaveEventFailure::UnknownObligation => SaveEventRefused::UnknownObligation,
                ServiceSaveEventFailure::InvalidRecurrence => SaveEventRefused::InvalidRecurrence,
                ServiceSaveEventFailure::RandomnessFailed => SaveEventRefused::RandomnessFailed,
                ServiceSaveEventFailure::DatabaseFailed => SaveEventRefused::DatabaseFailed,
            };
        }

        return $this->views([$event])[0] ?? SaveEventRefused::DatabaseFailed;
    }

    /**
     * Deletes the event, or the whole series.
     */
    #[\NoDiscard]
    public function deleteEvent(string $id): ?DeleteEventFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new DeleteEventDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->events()->deleteEvent($id)) {
            null => null,
            ServiceDeleteEventFailure::UnknownEvent => DeleteEventRefused::UnknownEvent,
            ServiceDeleteEventFailure::DatabaseFailed => DeleteEventRefused::DatabaseFailed,
        };
    }

    /**
     * A copy of the event with its own ID and slug, neither cancelled nor
     * skipping dates.
     */
    #[\NoDiscard]
    public function duplicateEvent(string $id): DuplicateEventFailure|EventView
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new DuplicateEventDenied($denied->principalIsAnonymous);
        }
        $copy = $this->assembly()->events()->duplicateEvent($id);
        if ($copy instanceof ServiceDuplicateEventFailure) {
            return match ($copy) {
                ServiceDuplicateEventFailure::UnknownEvent => DuplicateEventRefused::UnknownEvent,
                ServiceDuplicateEventFailure::RandomnessFailed => DuplicateEventRefused::RandomnessFailed,
                ServiceDuplicateEventFailure::DatabaseFailed => DuplicateEventRefused::DatabaseFailed,
            };
        }

        return $this->views([$copy])[0] ?? DuplicateEventRefused::DatabaseFailed;
    }

    /**
     * Skips a date of a series, or takes that back. To change one date,
     * skip it and create a single event.
     *
     * @param string $date the day in the instance's time zone, in the form YYYY-MM-DD
     */
    #[\NoDiscard]
    public function setSkipped(string $eventId, string $date, bool $skipped): EventView|SetSkippedFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new SetSkippedDenied($denied->principalIsAnonymous);
        }
        $event = $this->assembly()->events()->setSkipped($eventId, $date, $skipped);
        if ($event instanceof ServiceSetSkippedFailure) {
            return match ($event) {
                ServiceSetSkippedFailure::UnknownEvent => SetSkippedRefused::UnknownEvent,
                ServiceSetSkippedFailure::NotRepeating => SetSkippedRefused::NotRepeating,
                ServiceSetSkippedFailure::OutsideSeries => SetSkippedRefused::OutsideSeries,
                ServiceSetSkippedFailure::DatabaseFailed => SetSkippedRefused::DatabaseFailed,
            };
        }

        return $this->views([$event])[0] ?? SetSkippedRefused::DatabaseFailed;
    }

    /**
     * The semesters to filter events by, newest first, and the one that
     * includes today in the instance's time zone. Needs events.view and
     * whatever the semester calendar needs.
     */
    #[\NoDiscard]
    public function semesters(): SemesterChoices|SemestersFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new SemestersDenied($denied->principalIsAnonymous);
        }
        $semesters = $this->semesters->semesters();
        if ($semesters instanceof CalendarSemestersFailure) {
            return match (true) {
                $semesters instanceof CalendarSemestersDenied => new SemestersDenied($semesters->principalIsAnonymous),
                $semesters instanceof CalendarSemestersUnavailable => SemestersUnavailable::Failed,
            };
        }
        $today = Calendar::dayOf($this->clock->now());
        $current = array_find($semesters, static fn (CalendarSemester $semester): bool => $semester->startsOn <= $today && $semester->endsOn >= $today);

        return new SemesterChoices(
            array_map(static fn (CalendarSemester $semester): SemesterChoice => new SemesterChoice($semester->id, $semester->displayName, $semester->startsOn, $semester->endsOn), $semesters),
            $current?->id,
            InstanceTimeZone::NAME,
        );
    }

    /**
     * @return list<ObligationView>|ObligationsFailure by sort order and display name
     */
    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new ObligationsDenied($denied->principalIsAnonymous);
        }
        $obligations = $this->assembly()->obligations()->obligations();

        return $obligations instanceof ServiceObligationsFailure ? ObligationsUnavailable::DatabaseFailed : array_map(self::obligationView(...), $obligations);
    }

    /**
     * Creates a Verbindlichkeit at the end of the order when the ID is
     * null, otherwise changes it.
     */
    #[\NoDiscard]
    public function saveObligation(?string $id, string $displayName, string $abbreviation): ObligationView|SaveObligationFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new SaveObligationDenied($denied->principalIsAnonymous);
        }
        $obligation = $this->assembly()->obligations()->saveObligation($id, $displayName, $abbreviation);
        if ($obligation instanceof ServiceSaveObligationFailure) {
            return match ($obligation) {
                ServiceSaveObligationFailure::UnknownObligation => SaveObligationRefused::UnknownObligation,
                ServiceSaveObligationFailure::RandomnessFailed => SaveObligationRefused::RandomnessFailed,
                ServiceSaveObligationFailure::DatabaseFailed => SaveObligationRefused::DatabaseFailed,
            };
        }

        return self::obligationView($obligation);
    }

    /**
     * Puts the Verbindlichkeiten in the order of the IDs; unknown IDs are
     * ignored.
     *
     * @param list<string> $ids
     *
     * @return list<ObligationView>|ReorderObligationsFailure in the new order
     */
    #[\NoDiscard]
    public function reorderObligations(array $ids): array|ReorderObligationsFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new ReorderObligationsDenied($denied->principalIsAnonymous);
        }
        $obligations = $this->assembly()->obligations();
        if ($obligations->reorderObligations($ids) instanceof ServiceReorderObligationsFailure) {
            return ReorderObligationsUnavailable::DatabaseFailed;
        }
        $ordered = $obligations->obligations();

        return $ordered instanceof ServiceObligationsFailure ? ReorderObligationsUnavailable::DatabaseFailed : array_map(self::obligationView(...), $ordered);
    }

    /**
     * Deletes a Verbindlichkeit that no event uses.
     */
    #[\NoDiscard]
    public function deleteObligation(string $id): ?DeleteObligationFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new DeleteObligationDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->obligations()->deleteObligation($id)) {
            null => null,
            ServiceDeleteObligationFailure::UnknownObligation => DeleteObligationRefused::UnknownObligation,
            ServiceDeleteObligationFailure::InUse => DeleteObligationRefused::InUse,
            ServiceDeleteObligationFailure::DatabaseFailed => DeleteObligationRefused::DatabaseFailed,
        };
    }

    /**
     * The caller's personal feed, created with its token on first use. The
     * token is returned only then.
     */
    #[\NoDiscard]
    public function personalFeed(): PersonalFeed|PersonalFeedFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        $user = $this->security->principal()->user;
        if (null !== $denied || null === $user) {
            return new PersonalFeedDenied(null === $denied || $denied->principalIsAnonymous);
        }
        $feed = $this->assembly()->feeds()->openFeed($user->value);
        if ($feed instanceof OpenFeedFailure) {
            return match ($feed) {
                OpenFeedFailure::RandomnessFailed => PersonalFeedRefused::RandomnessFailed,
                OpenFeedFailure::DatabaseFailed => PersonalFeedRefused::DatabaseFailed,
            };
        }

        return self::personalFeedOf($feed);
    }

    /**
     * Replaces the caller's personal feed token at once and returns the
     * new one.
     */
    #[\NoDiscard]
    public function renewPersonalFeed(): PersonalFeed|RenewPersonalFeedFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        $user = $this->security->principal()->user;
        if (null !== $denied || null === $user) {
            return new RenewPersonalFeedDenied(null === $denied || $denied->principalIsAnonymous);
        }
        $feed = $this->assembly()->feeds()->renewFeed($user->value);
        if ($feed instanceof RenewFeedFailure) {
            return match ($feed) {
                RenewFeedFailure::RandomnessFailed => RenewPersonalFeedRefused::RandomnessFailed,
                RenewFeedFailure::DatabaseFailed => RenewPersonalFeedRefused::DatabaseFailed,
            };
        }

        return self::personalFeedOf($feed);
    }

    /**
     * The account a personal feed token belongs to. The feed request has
     * no session, so App/Composition asks it before it sets the principal;
     * the token itself is the authorization.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function feedAccount(#[\SensitiveParameter] string $token): FeedAccountFailure|string
    {
        $account = $this->assembly()->feeds()->feedAccount($token);
        if ($account instanceof ServiceFeedAccountFailure) {
            return match ($account) {
                ServiceFeedAccountFailure::UnknownToken => FeedAccountFailure::UnknownToken,
                ServiceFeedAccountFailure::DatabaseFailed => FeedAccountFailure::DatabaseFailed,
            };
        }

        return $account;
    }

    /**
     * The iCalendar feed of the events from one year back onward that the
     * principal sees: public events for everyone, internal ones too with
     * events.view.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function feed(): FeedFailure|string
    {
        $feed = $this->assembly()->feeds()->feed($this->seesInternal());

        return $feed instanceof ServiceFeedFailure ? FeedFailure::DatabaseFailed : $feed;
    }

    /**
     * The dates of the events in the range that the principal sees, by
     * start, for the website's list and calendar.
     *
     * @return list<OccurrenceView>|OccurrencesFailure
     */
    #[Unprotected]
    #[\NoDiscard]
    public function occurrences(\DateTimeImmutable $from, \DateTimeImmutable $to): array|OccurrencesFailure
    {
        $occurrences = $this->assembly()->events()->occurrences($from, $to);
        if ($occurrences instanceof ServiceOccurrencesFailure) {
            return match ($occurrences) {
                ServiceOccurrencesFailure::TooManyOccurrences => OccurrencesFailure::TooManyOccurrences,
                ServiceOccurrencesFailure::DatabaseFailed => OccurrencesFailure::DatabaseFailed,
            };
        }
        $internal = $this->seesInternal();
        $visible = array_values(array_filter($occurrences, static fn (Occurrence $occurrence): bool => $internal || $occurrence->event->isPublic));
        $events = $this->views(array_map(static fn (Occurrence $occurrence): Event => $occurrence->event, $visible));
        if (null === $events) {
            return OccurrencesFailure::DatabaseFailed;
        }

        return array_map(
            static fn (Occurrence $occurrence, EventView $event): OccurrenceView => new OccurrenceView(
                $event,
                $event->allDay ? Calendar::startOfDay($occurrence->startsAt->format('Y-m-d')) : $occurrence->startsAt,
                $event->allDay ? Calendar::startOfDay($occurrence->endsAt->format('Y-m-d')) : $occurrence->endsAt,
            ),
            $visible,
            $events,
        );
    }

    /**
     * Whether the principal sees internal events: the one visibility rule
     * of events (ADR 038).
     */
    private function seesInternal(): bool
    {
        return $this->security->principal()->holds(EventsPermission::View);
    }

    /**
     * The events with their Verbindlichkeiten, or null if those could not
     * be read.
     *
     * @param list<Event> $events
     *
     * @return null|list<EventView>
     */
    private function views(array $events): ?array
    {
        $obligations = $this->assembly()->obligations()->obligations();
        if ($obligations instanceof ServiceObligationsFailure) {
            return null;
        }
        $byId = [];
        foreach ($obligations as $obligation) {
            $byId[$obligation->id] = self::obligationView($obligation);
        }
        $views = [];
        foreach ($events as $event) {
            $obligation = $byId[$event->obligationId] ?? null;
            if (null === $obligation) {
                // The foreign key keeps every event's Verbindlichkeit.
                $this->logger->error('Event without its obligation', ['event' => $event->id]);

                return null;
            }
            $views[] = new EventView(
                $event->id,
                $event->title,
                $event->description,
                $event->locationName,
                $event->address,
                $event->dressCode,
                $event->allDay ? Calendar::startOfDay($event->startsAt->format('Y-m-d')) : $event->startsAt,
                $event->allDay ? Calendar::startOfDay($event->endsAt->format('Y-m-d')) : $event->endsAt,
                InstanceTimeZone::NAME,
                $event->allDay,
                $event->isPublic,
                $obligation,
                null !== $event->cancelledAt,
                $event->slug,
                null === $event->recurrence ? null : new RecurrenceView($event->recurrence->frequency->value, $event->recurrence->interval, $event->recurrence->until),
                $event->skippedDates,
                $event->sequence,
            );
        }

        return $views;
    }

    private static function obligationView(Obligation $obligation): ObligationView
    {
        return new ObligationView($obligation->id, $obligation->displayName, $obligation->abbreviation, $obligation->sortOrder);
    }

    private static function personalFeedOf(FeedAccess $feed): PersonalFeed
    {
        return new PersonalFeed($feed->token, $feed->createdAt);
    }

    private function assembly(): EventsAssembly
    {
        return $this->assembly ??= new EventsAssembly($this->persistence, $this->clock, $this->logger);
    }
}
