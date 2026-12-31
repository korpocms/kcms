<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Events\Domain\Extensions\CalendarSemester;
use Kcms\Features\Events\Domain\Extensions\EventDeletionListener;
use Kcms\Features\Events\Domain\Extensions\FurtherEntries;
use Kcms\Features\Events\Domain\Extensions\SemesterCalendar;
use Kcms\Features\Events\Domain\Extensions\SemestersFailure;
use Kcms\Features\Events\Domain\Internal\AllEventsFailure;
use Kcms\Features\Events\Domain\Internal\Assembly\EventsAssembly;
use Kcms\Features\Events\Domain\Internal\Calendar;
use Kcms\Features\Events\Domain\Internal\CalendarFailure as ServiceCalendarFailure;
use Kcms\Features\Events\Domain\Internal\DeleteEventFailure as ServiceDeleteEventFailure;
use Kcms\Features\Events\Domain\Internal\DeleteObligationFailure as ServiceDeleteObligationFailure;
use Kcms\Features\Events\Domain\Internal\DuplicateEventFailure as ServiceDuplicateEventFailure;
use Kcms\Features\Events\Domain\Internal\EventBySlugFailure;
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
use Kcms\Features\Events\Domain\Internal\SetDateCancelledFailure as ServiceSetDateCancelledFailure;
use Kcms\Features\Events\Domain\Internal\SetSkippedFailure as ServiceSetSkippedFailure;
use Kcms\Features\Events\Domain\Internal\UpcomingFailure;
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
 * ADR 038). The management area needs events.manage.
 *
 * Who sees which event is decided in one place, sees(): public events a
 * principal with events.view, which every principal holds, internal ones
 * only one with events.internal.view. The dates, the event pages, the
 * feeds, and the calendar on devices follow it for the principal of the request, which App/Composition
 * sets. An event the principal may not see answers like a missing one
 * (ADR 039).
 */
final class EventsFacade
{
    /** The longest range of days whose dates are listed at once. */
    private const int MAX_RANGE_DAYS = 400;

    /** How many next dates an event page shows. */
    private const int NEXT_DATES = 5;

    private ?EventsAssembly $assembly = null;

    /**
     * @param list<EventDeletionListener> $deletionListeners the features that delete their data of a deleted event
     * @param ?FurtherEntries             $furtherEntries    the dates of other features for the personal feed and the calendar on devices
     */
    public function __construct(
        private readonly Persistence $persistence,
        private readonly Clock $clock,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly SemesterCalendar $semesters,
        private readonly array $deletionListeners = [],
        private readonly ?FurtherEntries $furtherEntries = null,
    ) {}

    /**
     * The events whose first day in the instance's time zone lies from the
     * first day to before the last, by start, for the management area. A
     * search covers every event; each of its words must occur in the
     * title, location name, address, description, or dress code.
     *
     * @param string $from the first day, in the form YYYY-MM-DD
     * @param string $to   the day after the last day, in the form YYYY-MM-DD
     */
    #[\NoDiscard]
    public function events(string $from, string $to, ?string $search): EventSelection|EventsFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new EventsDenied($denied->principalIsAnonymous);
        }
        if ($to < $from) {
            return EventsRefused::InvalidRange;
        }
        $events = $this->assembly()->events()->events($from, $to, $search ?? '');
        if ($events instanceof ServiceEventsFailure) {
            return EventsRefused::DatabaseFailed;
        }
        $views = $this->views($events);

        return null === $views ? EventsRefused::DatabaseFailed : new EventSelection($views, InstanceTimeZone::NAME);
    }

    #[\NoDiscard]
    public function event(string $id): EventFailure|EventView
    {
        $denied = $this->security->require(EventsPermission::Manage);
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

        $deleted = $this->assembly()->events()->deleteEvent($id);
        if (null !== $deleted) {
            return match ($deleted) {
                ServiceDeleteEventFailure::UnknownEvent => DeleteEventRefused::UnknownEvent,
                ServiceDeleteEventFailure::DatabaseFailed => DeleteEventRefused::DatabaseFailed,
            };
        }
        foreach ($this->deletionListeners as $listener) {
            $failure = $listener->eventDeleted($id);
            if (null !== $failure) {
                // The event stays deleted: what is left belongs to an event nobody sees.
                $this->logger->error('Data of a deleted event not removed', ['failure' => $failure, 'event' => $id]);
            }
        }

        return null;
    }

    /**
     * Every event the principal sees, with the one visibility rule of
     * events (ADR 038), by start, newest first. Other features use it to
     * show their data of an event only to those who see the event.
     *
     * @return EventSummariesFailure|list<EventSummary>
     */
    #[\NoDiscard]
    public function eventSummaries(): array|EventSummariesFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new EventSummariesDenied($denied->principalIsAnonymous);
        }
        // ponytail: reads every event per call, like eventSpan(); a query by
        // IDs once a Verbindung has thousands of events.
        $events = $this->assembly()->events()->allEvents();
        if ($events instanceof AllEventsFailure) {
            return EventSummariesUnavailable::DatabaseFailed;
        }
        $seen = array_values(array_filter($events, $this->sees(...)));
        usort($seen, static fn (Event $a, Event $b): int => $b->startsAt <=> $a->startsAt);

        return array_map(
            static fn (Event $event): EventSummary => new EventSummary($event->id, $event->title, Calendar::firstDay($event), $event->startsAt, $event->allDay, $event->isPublic),
            $seen,
        );
    }

    /**
     * A copy of the event with its own ID and slug, neither cancelled nor
     * skipping or cancelling dates.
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
     * skip it and create a single event. Skipping a cancelled date takes
     * back its cancellation.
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
     * Cancels a date of a series, or takes that back. The date stays in
     * lists and feeds, marked as cancelled. Cancelling a skipped date
     * takes back its skip.
     *
     * @param string $date the day in the instance's time zone, in the form YYYY-MM-DD
     */
    #[\NoDiscard]
    public function setDateCancelled(string $eventId, string $date, bool $cancelled): EventView|SetDateCancelledFailure
    {
        $denied = $this->security->require(EventsPermission::Manage);
        if (null !== $denied) {
            return new SetDateCancelledDenied($denied->principalIsAnonymous);
        }
        $event = $this->assembly()->events()->setDateCancelled($eventId, $date, $cancelled);
        if ($event instanceof ServiceSetDateCancelledFailure) {
            return match ($event) {
                ServiceSetDateCancelledFailure::UnknownEvent => SetDateCancelledRefused::UnknownEvent,
                ServiceSetDateCancelledFailure::NotRepeating => SetDateCancelledRefused::NotRepeating,
                ServiceSetDateCancelledFailure::OutsideSeries => SetDateCancelledRefused::OutsideSeries,
                ServiceSetDateCancelledFailure::DatabaseFailed => SetDateCancelledRefused::DatabaseFailed,
            };
        }

        return $this->views([$event])[0] ?? SetDateCancelledRefused::DatabaseFailed;
    }

    /**
     * @return list<ObligationView>|ObligationsFailure by sort order and display name
     */
    #[\NoDiscard]
    public function obligations(): array|ObligationsFailure
    {
        $denied = $this->security->require(EventsPermission::InternalView);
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
     * The caller's personal feed, created with its token on first use.
     * Needs a session.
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
     * principal sees, with the dates other features have for it. An
     * anonymous principal, who also reads the public feed, gets events
     * only, and none without events.view.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function feed(): FeedFailure|string
    {
        $feed = $this->assembly()->feeds()->feed($this->sees(...), $this->security->principal()->isAnonymous() ? null : $this->furtherEntries);
        if ($feed instanceof ServiceFeedFailure) {
            return match ($feed) {
                ServiceFeedFailure::DatabaseFailed => FeedFailure::DatabaseFailed,
                ServiceFeedFailure::FurtherEntriesFailed => FeedFailure::FurtherEntriesFailed,
            };
        }

        return $feed;
    }

    /**
     * The entries of the principal's feed one by one, for the calendar on
     * the caller's devices (ADR 046).
     *
     * An anonymous principal gets none, not even the public events it may
     * see: it stands for a revoked device or a blocked account, whose
     * copies the empty calendar removes.
     *
     * @return CalendarFailure|list<CalendarEntryView> by start
     */
    #[Unprotected]
    #[\NoDiscard]
    public function calendar(): array|CalendarFailure
    {
        if ($this->security->principal()->isAnonymous()) {
            return [];
        }
        $events = $this->assembly()->feeds()->calendar($this->sees(...), $this->furtherEntries);
        if ($events instanceof ServiceCalendarFailure) {
            return match ($events) {
                ServiceCalendarFailure::DatabaseFailed => CalendarFailure::DatabaseFailed,
                ServiceCalendarFailure::FurtherEntriesFailed => CalendarFailure::FurtherEntriesFailed,
            };
        }

        return array_map(static fn (Event $event): CalendarEntryView => new CalendarEntryView($event->id, Calendar::single($event), ...Calendar::span($event)), $events);
    }

    /**
     * The dates that start from the first day to before the last in the
     * instance's time zone, of the events the principal sees, by start.
     * Skipped dates are left out; a cancelled date is cancelled by itself
     * or with its whole series.
     *
     * @param string $from the first day, in the form YYYY-MM-DD
     * @param string $to   the day after the last day, in the form YYYY-MM-DD, at most 400 days later
     */
    #[\NoDiscard]
    public function occurrences(string $from, string $to): OccurrenceSelection|OccurrencesFailure
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new OccurrencesDenied($denied->principalIsAnonymous);
        }
        $utc = new \DateTimeZone('UTC');
        $days = Calendar::day($from, $utc)->diff(Calendar::day($to, $utc));
        if (1 === $days->invert || $days->days > self::MAX_RANGE_DAYS) {
            return OccurrencesRefused::InvalidRange;
        }
        $occurrences = $this->assembly()->events()->occurrences(Calendar::startOfDay($from), Calendar::startOfDay($to));
        if ($occurrences instanceof ServiceOccurrencesFailure) {
            return match ($occurrences) {
                ServiceOccurrencesFailure::TooManyOccurrences => OccurrencesRefused::TooManyOccurrences,
                ServiceOccurrencesFailure::DatabaseFailed => OccurrencesRefused::DatabaseFailed,
            };
        }
        $obligations = $this->obligationsById();
        if (null === $obligations) {
            return OccurrencesRefused::DatabaseFailed;
        }
        $internal = $this->seesInternal();
        $views = [];
        foreach ($occurrences as $occurrence) {
            $event = $occurrence->event;
            $date = Calendar::dayOfOccurrence($occurrence);
            // The store selects whole series; a date before the range is not in it.
            if (!$this->sees($event) || $date < $from || $date >= $to) {
                continue;
            }
            $views[] = new OccurrenceView(
                $event->id,
                $event->slug,
                $date,
                $event->title,
                $event->description,
                $event->locationName,
                $event->address,
                $event->dressCode,
                $event->allDay ? Calendar::startOfDay($occurrence->startsAt->format('Y-m-d')) : $occurrence->startsAt,
                $event->allDay ? Calendar::startOfDay($occurrence->endsAt->format('Y-m-d')) : $occurrence->endsAt,
                $event->allDay,
                $event->isPublic,
                self::isCancelled($event, $date),
                $internal ? $obligations[$event->obligationId] ?? null : null,
            );
        }

        $span = $this->eventSpan();
        if (null === $span) {
            return OccurrencesRefused::DatabaseFailed;
        }

        return new OccurrenceSelection($views, InstanceTimeZone::NAME, $internal, $this->security->principal()->holds(EventsPermission::Manage), $this->semestersBetween($from, $to), $span[0], $span[1]);
    }

    /**
     * The page of the event with the slug, with up to five dates from today
     * on. An event the principal may not see answers like a missing one.
     */
    #[\NoDiscard]
    public function eventPage(string $slug): EventPageFailure|EventPageView
    {
        $denied = $this->security->require(EventsPermission::View);
        if (null !== $denied) {
            return new EventPageDenied($denied->principalIsAnonymous);
        }
        $events = $this->assembly()->events();
        $event = $events->eventBySlug($slug);
        if ($event instanceof EventBySlugFailure) {
            return match ($event) {
                EventBySlugFailure::UnknownEvent => EventPageRefused::UnknownEvent,
                EventBySlugFailure::DatabaseFailed => EventPageRefused::DatabaseFailed,
            };
        }
        if (!$this->sees($event)) {
            return EventPageRefused::UnknownEvent;
        }
        $upcoming = $events->upcoming($event, self::NEXT_DATES);
        if ($upcoming instanceof UpcomingFailure) {
            return EventPageRefused::TooManyOccurrences;
        }
        $view = $this->views([$event])[0] ?? null;
        if (null === $view) {
            return EventPageRefused::DatabaseFailed;
        }

        return new EventPageView(
            $view->id,
            $view->slug,
            $view->title,
            $view->description,
            $view->locationName,
            $view->address,
            $view->dressCode,
            $view->startsAt,
            $view->endsAt,
            $view->timeZone,
            $view->allDay,
            $view->isPublic,
            $view->cancelled,
            $this->seesInternal() ? $view->obligation : null,
            $view->recurrence,
            $view->skippedDates,
            $view->cancelledDates,
            array_map(
                static fn (Occurrence $occurrence): DateView => new DateView(
                    Calendar::dayOfOccurrence($occurrence),
                    $event->allDay ? Calendar::startOfDay($occurrence->startsAt->format('Y-m-d')) : $occurrence->startsAt,
                    $event->allDay ? Calendar::startOfDay($occurrence->endsAt->format('Y-m-d')) : $occurrence->endsAt,
                    self::isCancelled($event, Calendar::dayOfOccurrence($occurrence)),
                ),
                $upcoming,
            ),
        );
    }

    /**
     * The first and the last day of the events the principal sees, both
     * null without any, or null if the events could not be read.
     *
     * @return null|array{?string, ?string}
     */
    private function eventSpan(): ?array
    {
        // ponytail: reads every event per request; a MIN/MAX query in the
        // store once a Verbindung has thousands of events.
        $events = $this->assembly()->events()->allEvents();
        if ($events instanceof AllEventsFailure) {
            return null;
        }
        $seen = array_values(array_filter($events, $this->sees(...)));
        if ([] === $seen) {
            return [null, null];
        }

        return [min(array_map(Calendar::firstDay(...), $seen)), max(array_map(Calendar::lastDay(...), $seen))];
    }

    /**
     * The semesters that overlap the days from the first to before the
     * last, by start. They only name the dates, so without them the dates
     * are still shown.
     *
     * @return list<OccurrenceSemester>
     */
    private function semestersBetween(string $from, string $to): array
    {
        $semesters = $this->semesters->semesters();
        if ($semesters instanceof SemestersFailure) {
            return [];
        }
        $overlapping = array_values(array_filter($semesters, static fn (CalendarSemester $semester): bool => $semester->startsOn < $to && (null === $semester->endsOn || $semester->endsOn >= $from)));
        usort($overlapping, static fn (CalendarSemester $a, CalendarSemester $b): int => $a->startsOn <=> $b->startsOn);

        return array_map(static fn (CalendarSemester $semester): OccurrenceSemester => new OccurrenceSemester($semester->displayName, $semester->startsOn, $semester->endsOn), $overlapping);
    }

    /**
     * Whether the principal sees the event: the one visibility rule of
     * events (ADR 038). Public events need events.view, internal ones
     * events.internal.view.
     */
    private function sees(Event $event): bool
    {
        return $this->security->principal()->holds(EventsPermission::View) && ($event->isPublic || $this->seesInternal());
    }

    private function seesInternal(): bool
    {
        return $this->security->principal()->holds(EventsPermission::InternalView);
    }

    /**
     * The Verbindlichkeiten by ID, or null if they could not be read.
     *
     * @return null|array<string, ObligationView>
     */
    private function obligationsById(): ?array
    {
        $obligations = $this->assembly()->obligations()->obligations();
        if ($obligations instanceof ServiceObligationsFailure) {
            return null;
        }
        $byId = [];
        foreach ($obligations as $obligation) {
            $byId[$obligation->id] = self::obligationView($obligation);
        }

        return $byId;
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
        $byId = $this->obligationsById();
        if (null === $byId) {
            return null;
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
                $event->cancelledDates,
                $event->sequence,
            );
        }

        return $views;
    }

    /**
     * Whether the date of the event is cancelled, by itself or with its
     * whole series.
     */
    private static function isCancelled(Event $event, string $date): bool
    {
        return null !== $event->cancelledAt || in_array($date, $event->cancelledDates, true);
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
