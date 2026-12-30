<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Internal;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Events\Domain\Model\Event;
use Kcms\Features\Events\Domain\Model\Occurrence;
use Sabre\VObject\Component\VCalendar;
use Sabre\VObject\InvalidDataException;
use Sabre\VObject\Recur\EventIterator;
use Sabre\VObject\Recur\MaxInstancesExceededException;
use Sabre\VObject\Recur\NoInstancesException;

/**
 * Events as iCalendar (RFC 5545) through sabre/vobject (ADR 038): the
 * feeds, single events for devices, and the dates of a series. Times of day and repetitions use the
 * instance's time zone, so a weekly event at 20:00 stays at 20:00 across
 * daylight saving.
 */
final class Calendar
{
    private const string PRODUCT = '-//KCMS//Veranstaltungen//DE';

    private function __construct() {}

    /**
     * The feed of the events, with the time zone definition their times
     * refer to.
     *
     * @param list<Event> $events
     */
    public static function feed(array $events, \DateTimeImmutable $now): string
    {
        $calendar = new VCalendar(['PRODID' => self::PRODUCT, 'CALSCALE' => 'GREGORIAN', 'X-WR-CALNAME' => 'Veranstaltungen', 'X-WR-TIMEZONE' => InstanceTimeZone::NAME]);
        self::addTimeZone($calendar, self::plusDays($now, -2 * 366)->setTime(0, 0), self::plusDays($now, 10 * 366));
        foreach ($events as $event) {
            self::addEvent($calendar, $event);
        }

        return $calendar->serialize();
    }

    /**
     * The event as an iCalendar object of its own, for the calendar on
     * devices (ADR 046). It depends on the event alone and not on today,
     * as the feed does: apps load it again whenever a byte changes. So its
     * time zone definition covers the years of the event.
     */
    public static function single(Event $event): string
    {
        $calendar = new VCalendar(['PRODID' => self::PRODUCT, 'CALSCALE' => 'GREGORIAN']);
        $zone = InstanceTimeZone::zone();
        [$start, $end] = self::span($event);
        self::addTimeZone(
            $calendar,
            $start->setTimezone($zone)->modify('first day of January this year')->setTime(0, 0),
            $end->setTimezone($zone)->modify('first day of January next year')->setTime(0, 0),
        );
        self::addEvent($calendar, $event);

        return $calendar->serialize();
    }

    /**
     * The time from the start of the event to the first moment after it,
     * or after the last date of a series, in UTC. All-day events reach
     * from midnight to midnight in the instance's time zone.
     *
     * @return array{\DateTimeImmutable, \DateTimeImmutable}
     */
    public static function span(Event $event): array
    {
        $zone = InstanceTimeZone::zone();
        $start = $event->allDay ? self::day($event->startsAt->format('Y-m-d'), $zone) : $event->startsAt;
        $end = $event->allDay ? self::plusDays(self::day($event->endsAt->format('Y-m-d'), $zone), 1) : $event->endsAt;
        if (null !== $event->recurrence) {
            $end = self::plusDays($end->setTimezone($zone), self::daysAfterStart($event, $event->recurrence->until));
        }

        return [self::utc($start), self::utc($end)];
    }

    /**
     * The dates of the event that overlap the range, in order, at most the
     * limit. A series skips its skipped dates.
     *
     * @return DatesFailure|list<Occurrence>
     */
    #[\NoDiscard]
    public static function dates(Event $event, \DateTimeImmutable $from, \DateTimeImmutable $to, int $limit = PHP_INT_MAX): array|DatesFailure
    {
        $calendar = new VCalendar(['PRODID' => self::PRODUCT]);
        $zone = InstanceTimeZone::zone();

        $vevent = $calendar->createComponent('VEVENT', [], false);
        foreach (self::eventProperties($event) as [$name, $value, $parameters]) {
            $vevent->add($name, $value, $parameters);
        }
        $calendar->add($vevent);

        try {
            $dates = new EventIterator($vevent, null, $zone);
            $dates->fastForward($from);
            $occurrences = [];
            while ($dates->valid() && $dates->getDtStart() < $to && count($occurrences) < $limit) {
                $occurrences[] = self::occurrence($event, $dates->getDtStart(), $dates->getDtEnd());
                $dates->next();
            }
        } catch (NoInstancesException) {
            return [];
        } catch (MaxInstancesExceededException) {
            return DatesFailure::TooManyOccurrences;
        } catch (InvalidDataException $invalid) {
            throw new Unrecoverable('the iCalendar data of an event is valid: KCMS writes it itself', $invalid);
        }

        return $occurrences;
    }

    /**
     * The start of the day in the instance's time zone, in UTC.
     */
    public static function startOfDay(string $day): \DateTimeImmutable
    {
        return self::utc(self::day($day, InstanceTimeZone::zone()));
    }

    /**
     * Midnight of the day, in the form YYYY-MM-DD, in the zone.
     */
    public static function day(string $day, \DateTimeZone $zone): \DateTimeImmutable
    {
        $midnight = \DateTimeImmutable::createFromFormat('!Y-m-d', $day, $zone);
        if (false === $midnight) {
            throw new Unrecoverable("the day {$day} has the form YYYY-MM-DD: request schemas and DATE columns allow no other");
        }

        return $midnight;
    }

    /**
     * The day of the time in the instance's time zone, in the form
     * YYYY-MM-DD.
     */
    public static function dayOf(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(InstanceTimeZone::zone())->format('Y-m-d');
    }

    /**
     * The day of the date in the instance's time zone, in the form
     * YYYY-MM-DD.
     */
    public static function dayOfOccurrence(Occurrence $occurrence): string
    {
        return $occurrence->event->allDay ? $occurrence->startsAt->format('Y-m-d') : self::dayOf($occurrence->startsAt);
    }

    /**
     * The first day of the event in the instance's time zone.
     */
    public static function firstDay(Event $event): string
    {
        return $event->allDay ? $event->startsAt->format('Y-m-d') : self::dayOf($event->startsAt);
    }

    /**
     * The last day of the event in the instance's time zone: the end of
     * its repetitions, or else its own last day.
     */
    public static function lastDay(Event $event): string
    {
        if (null !== $event->recurrence) {
            return $event->recurrence->until;
        }

        return $event->allDay ? $event->endsAt->format('Y-m-d') : self::dayOf($event->endsAt);
    }

    /**
     * The same time of day the given number of days later, in the time's
     * own zone.
     */
    public static function plusDays(\DateTimeImmutable $time, int $days): \DateTimeImmutable
    {
        return $time->setDate((int) $time->format('Y'), (int) $time->format('n'), (int) $time->format('j') + $days);
    }

    /**
     * Adds the event, and a cancelled copy for each cancelled date of a
     * series.
     *
     * @param VCalendar<int, mixed> $calendar
     */
    private static function addEvent(VCalendar $calendar, Event $event): void
    {
        $vevent = $calendar->createComponent('VEVENT', [], false);
        foreach (self::eventProperties($event) as [$name, $value, $parameters]) {
            $vevent->add($name, $value, $parameters);
        }
        $calendar->add($vevent);
        foreach ($event->cancelledDates as $date) {
            $override = $calendar->createComponent('VEVENT', [], false);
            foreach (self::cancelledDateProperties($event, $date) as [$name, $value, $parameters]) {
                $override->add($name, $value, $parameters);
            }
            $calendar->add($override);
        }
    }

    /**
     * Adds the definition of the instance's time zone for the range.
     *
     * @param VCalendar<int, mixed> $calendar
     */
    private static function addTimeZone(VCalendar $calendar, \DateTimeImmutable $from, \DateTimeImmutable $to): void
    {
        $timeZone = $calendar->createComponent('VTIMEZONE', ['TZID' => InstanceTimeZone::NAME]);
        foreach (self::timeZoneParts($from, $to) as [$name, $properties]) {
            $timeZone->add($calendar->createComponent($name, $properties, false));
        }
        $calendar->add($timeZone);
    }

    /**
     * The properties of the event's VEVENT, each as name, value, and
     * parameters, in the order sabre/vobject writes them.
     *
     * @return list<array{string, array<string, string>|\DateTimeInterface|int|string, array<string, string>}>
     */
    private static function eventProperties(Event $event): array
    {
        $zone = InstanceTimeZone::zone();
        $dressCode = self::text($event->dressCode);
        $location = implode(', ', array_filter([self::text($event->locationName), self::text($event->address)], static fn (string $part): bool => '' !== $part));
        $description = implode("\n\n", array_filter([self::text($event->description), '' === $dressCode ? '' : 'Dresscode: '.$dressCode], static fn (string $part): bool => '' !== $part));
        $cancelled = null !== $event->cancelledAt;
        $properties = [
            ['UID', $event->id, []],
            ['DTSTAMP', $event->updatedAt, []],
            ['CREATED', $event->createdAt, []],
            ['LAST-MODIFIED', $event->updatedAt, []],
            ['SEQUENCE', $event->sequence, []],
            // Apple Calendar shows a cancelled event like any other, so the
            // prefix is the only sign it gives (ADR 038).
            ['SUMMARY', ($cancelled ? 'Abgesagt: ' : '').self::text($event->title), []],
            ['STATUS', $cancelled ? 'CANCELLED' : 'CONFIRMED', []],
            ['TRANSP', $cancelled ? 'TRANSPARENT' : 'OPAQUE', []],
            ['CLASS', $event->isPublic ? 'PUBLIC' : 'PRIVATE', []],
        ];
        if ('' !== $location) {
            $properties[] = ['LOCATION', $location, []];
        }
        if ('' !== $description) {
            $properties[] = ['DESCRIPTION', $description, []];
        }
        if ($event->allDay) {
            $properties[] = ['DTSTART', $event->startsAt->format('Ymd'), ['VALUE' => 'DATE']];
            // DTEND of a date is exclusive: the day after the last day.
            $properties[] = ['DTEND', self::plusDays($event->endsAt, 1)->format('Ymd'), ['VALUE' => 'DATE']];
        } else {
            $properties[] = ['DTSTART', $event->startsAt->setTimezone($zone), []];
            $properties[] = ['DTEND', $event->endsAt->setTimezone($zone), []];
        }
        $recurrence = $event->recurrence;
        if (null === $recurrence) {
            return $properties;
        }
        // With a TZID start, UNTIL is a UTC time: the end of the last day.
        $lastSecond = new \DateTimeImmutable()->setTimestamp(self::plusDays(self::day($recurrence->until, $zone), 1)->getTimestamp() - 1);
        $properties[] = ['RRULE', [
            'FREQ' => strtoupper($recurrence->frequency->value),
            'INTERVAL' => (string) $recurrence->interval,
            'UNTIL' => $event->allDay ? str_replace('-', '', $recurrence->until) : self::utc($lastSecond)->format('Ymd\THis\Z'),
        ], []];
        $start = $event->startsAt->setTimezone($zone);
        foreach ($event->skippedDates as $date) {
            $properties[] = $event->allDay
                ? ['EXDATE', str_replace('-', '', $date), ['VALUE' => 'DATE']]
                : ['EXDATE', self::day($date, $zone)->setTime((int) $start->format('G'), (int) $start->format('i'), (int) $start->format('s')), []];
        }

        return $properties;
    }

    /**
     * The properties of the VEVENT that replaces one date of the series
     * with a cancelled copy (RFC 5545 RECURRENCE-ID), so calendar apps
     * show that date like a cancelled single event.
     *
     * @return list<array{string, array<string, string>|\DateTimeInterface|int|string, array<string, string>}>
     */
    private static function cancelledDateProperties(Event $event, string $date): array
    {
        $days = self::daysAfterStart($event, $date);
        // Timed dates move in the instance's time zone to keep their time of day across daylight saving.
        $shift = static fn (\DateTimeImmutable $time): \DateTimeImmutable => $event->allDay
            ? self::plusDays($time, $days)
            : self::utc(self::plusDays($time->setTimezone(InstanceTimeZone::zone()), $days));
        $single = new Event(
            $event->id,
            $event->title,
            $event->description,
            $event->locationName,
            $event->address,
            $event->dressCode,
            $shift($event->startsAt),
            $shift($event->endsAt),
            $event->allDay,
            $event->isPublic,
            $event->obligationId,
            $event->slug,
            $event->updatedAt,
            null,
            [],
            [],
            $event->sequence,
            $event->createdAt,
            $event->updatedAt,
        );
        $properties = self::eventProperties($single);
        foreach ($properties as [$name, $value, $parameters]) {
            if ('DTSTART' === $name) {
                $properties[] = ['RECURRENCE-ID', $value, $parameters];
            }
        }

        return $properties;
    }

    /**
     * The number of days from the first day of the event to the day, in
     * the form YYYY-MM-DD.
     */
    private static function daysAfterStart(Event $event, string $day): int
    {
        $utc = new \DateTimeZone('UTC');

        return (int) self::day(self::firstDay($event), $utc)->diff(self::day($day, $utc))->format('%r%a');
    }

    /**
     * The text without the control characters that neither iCalendar nor
     * XML can hold: one of them would make the answer with all events
     * unreadable for devices. The only line break is "\n".
     */
    private static function text(string $value): string
    {
        return preg_replace(['/\r\n?/', '/[^\x{9}\x{A}\x{20}-\x{D7FF}\x{E000}-\x{FFFD}\x{10000}-\x{10FFFF}]/u'], ["\n", ''], $value)
            ?? throw new Unrecoverable('the database stores valid UTF-8 only');
    }

    private static function occurrence(Event $event, ?\DateTimeImmutable $start, ?\DateTimeImmutable $end): Occurrence
    {
        if (null === $start || null === $end) {
            throw new Unrecoverable('an iterated date of an event has a start and an end: KCMS writes both');
        }
        if ($event->allDay) {
            $utc = new \DateTimeZone('UTC');

            return new Occurrence($event, self::day($start->format('Y-m-d'), $utc), self::plusDays(self::day($end->format('Y-m-d'), $utc), -1));
        }

        return new Occurrence($event, self::utc($start), self::utc($end));
    }

    /**
     * The parts of the definition of the instance's time zone: one
     * STANDARD or DAYLIGHT part per change of its offset in the range, and
     * the one in effect at its start, so calendar apps need no own copy of
     * the zone.
     *
     * @return list<array{string, array<string, string>}>
     */
    private static function timeZoneParts(\DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        $parts = [];
        $offset = null;
        foreach (InstanceTimeZone::zone()->getTransitions($from->getTimestamp(), $to->getTimestamp()) as $transition) {
            $before = $offset ?? $transition['offset'];
            $offset = $transition['offset'];
            $local = new \DateTimeImmutable()->setTimestamp($transition['ts'] + $before)->setTimezone(new \DateTimeZone('UTC'));
            $parts[] = [$transition['isdst'] ? 'DAYLIGHT' : 'STANDARD', [
                'DTSTART' => $local->format('Ymd\THis'),
                'TZOFFSETFROM' => self::offset($before),
                'TZOFFSETTO' => self::offset($offset),
                'TZNAME' => $transition['abbr'],
            ]];
        }

        return $parts;
    }

    private static function offset(int $seconds): string
    {
        return sprintf('%s%02d%02d', $seconds < 0 ? '-' : '+', intdiv(abs($seconds), 3600), intdiv(abs($seconds) % 3600, 60));
    }

    private static function utc(\DateTimeImmutable $time): \DateTimeImmutable
    {
        return $time->setTimezone(new \DateTimeZone('UTC'));
    }
}
