<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Events\Domain\PublicApi\DateView;
use Kcms\Features\Events\Domain\PublicApi\EventPageView;
use Kcms\Features\Events\Domain\PublicApi\EventView;
use Kcms\Features\Events\Domain\PublicApi\ObligationView;
use Kcms\Features\Events\Domain\PublicApi\OccurrenceView;
use Kcms\Features\Events\Domain\PublicApi\PersonalFeed;
use Kcms\Features\Events\Presentation\Api\Models\Event;
use Kcms\Features\Events\Presentation\Api\Models\EventObligation;
use Kcms\Features\Events\Presentation\Api\Models\EventPage;
use Kcms\Features\Events\Presentation\Api\Models\EventPageNextOccurrencesItem;
use Kcms\Features\Events\Presentation\Api\Models\EventPageObligation;
use Kcms\Features\Events\Presentation\Api\Models\EventPageRecurrence;
use Kcms\Features\Events\Presentation\Api\Models\EventRecurrence;
use Kcms\Features\Events\Presentation\Api\Models\EventsErrorCode;
use Kcms\Features\Events\Presentation\Api\Models\FeedLinks;
use Kcms\Features\Events\Presentation\Api\Models\Obligation;
use Kcms\Features\Events\Presentation\Api\Models\Occurrence;
use Kcms\Features\Events\Presentation\Api\Models\OccurrenceObligation;

/**
 * Maps events, Verbindlichkeiten, feeds, and refused changes to the API
 * (ADR 032). Times go out as UTC timestamps in RFC 3339 form.
 */
final class EventsModel
{
    /** The path of the public feed (ADR 038). */
    public const string PUBLIC_FEED_PATH = '/feeds/events.ics';

    private function __construct() {}

    public static function event(EventView $event): Event
    {
        return new Event(
            $event->id,
            $event->title,
            $event->description,
            $event->locationName,
            $event->address,
            $event->dressCode,
            self::timestamp($event->startsAt),
            self::timestamp($event->endsAt),
            $event->timeZone,
            $event->allDay,
            $event->isPublic,
            new EventObligation($event->obligation->id, $event->obligation->displayName, $event->obligation->abbreviation),
            $event->cancelled,
            $event->slug,
            null === $event->recurrence ? null : new EventRecurrence($event->recurrence->frequency, $event->recurrence->interval, $event->recurrence->until),
            $event->skippedDates,
            $event->cancelledDates,
            $event->sequence,
        );
    }

    public static function occurrence(OccurrenceView $occurrence): Occurrence
    {
        $obligation = $occurrence->obligation;

        return new Occurrence(
            $occurrence->eventId,
            $occurrence->slug,
            $occurrence->date,
            $occurrence->title,
            $occurrence->description,
            $occurrence->locationName,
            $occurrence->address,
            $occurrence->dressCode,
            self::timestamp($occurrence->startsAt),
            self::timestamp($occurrence->endsAt),
            $occurrence->allDay,
            $occurrence->isPublic,
            $occurrence->cancelled,
            null === $obligation ? null : new OccurrenceObligation($obligation->id, $obligation->displayName, $obligation->abbreviation),
        );
    }

    public static function page(EventPageView $page): EventPage
    {
        $obligation = $page->obligation;
        $recurrence = $page->recurrence;

        return new EventPage(
            $page->eventId,
            $page->slug,
            $page->title,
            $page->description,
            $page->locationName,
            $page->address,
            $page->dressCode,
            self::timestamp($page->startsAt),
            self::timestamp($page->endsAt),
            $page->timeZone,
            $page->allDay,
            $page->isPublic,
            $page->cancelled,
            null === $obligation ? null : new EventPageObligation($obligation->id, $obligation->displayName, $obligation->abbreviation),
            null === $recurrence ? null : new EventPageRecurrence($recurrence->frequency, $recurrence->interval, $recurrence->until),
            $page->skippedDates,
            $page->cancelledDates,
            array_map(static fn (DateView $date): EventPageNextOccurrencesItem => new EventPageNextOccurrencesItem($date->date, self::timestamp($date->startsAt), self::timestamp($date->endsAt), $date->cancelled), $page->nextOccurrences),
        );
    }

    public static function obligation(ObligationView $obligation): Obligation
    {
        return new Obligation($obligation->id, $obligation->displayName, $obligation->abbreviation, $obligation->sortOrder);
    }

    /**
     * The feed links for the origin the request was sent to.
     */
    public static function feedLinks(string $origin, PersonalFeed $feed): FeedLinks
    {
        return new FeedLinks(
            $origin.self::PUBLIC_FEED_PATH,
            $origin.'/feeds/'.$feed->token.'.ics',
        );
    }

    /**
     * A timestamp of the request in RFC 3339 form, or null if it does not
     * parse. The request schema allows fractional seconds and any offset.
     */
    public static function time(string $timestamp): ?\DateTimeImmutable
    {
        foreach (['!Y-m-d\TH:i:sP', '!Y-m-d\TH:i:s.uP'] as $format) {
            $time = \DateTimeImmutable::createFromFormat($format, strtoupper($timestamp));
            if (false !== $time) {
                return $time->setTimezone(new \DateTimeZone('UTC'));
            }
        }

        return null;
    }

    public static function unknownEvent(): Problem
    {
        return Problem::businessError(EventsErrorCode::UnknownEvent->value, 'No event has this ID.');
    }

    public static function titleMissing(): Problem
    {
        return Problem::businessError(EventsErrorCode::TitleMissing->value, 'An event needs a title.');
    }

    public static function endsBeforeStart(): Problem
    {
        return Problem::businessError(EventsErrorCode::EndsBeforeStart->value, 'The event ends before it starts.');
    }

    public static function unknownObligation(): Problem
    {
        return Problem::businessError(EventsErrorCode::UnknownObligation->value, 'No Verbindlichkeit has this ID.');
    }

    public static function invalidRecurrence(): Problem
    {
        return Problem::businessError(EventsErrorCode::InvalidRecurrence->value, 'The repetition ends before the event starts.');
    }

    public static function notRepeating(): Problem
    {
        return Problem::businessError(EventsErrorCode::NotRepeating->value, 'The event does not repeat.');
    }

    public static function outsideSeries(): Problem
    {
        return Problem::businessError(EventsErrorCode::OutsideSeries->value, 'The date is outside the series.');
    }

    public static function obligationInUse(): Problem
    {
        return Problem::businessError(EventsErrorCode::ObligationInUse->value, 'Events use this Verbindlichkeit.');
    }

    public static function invalidRange(): Problem
    {
        return Problem::businessError(EventsErrorCode::InvalidRange->value, 'The range ends before it starts or is too long.');
    }

    private static function timestamp(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }
}
