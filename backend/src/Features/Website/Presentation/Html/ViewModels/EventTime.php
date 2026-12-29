<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Features\Website\Domain\PublicApi\UpcomingEventView;

/**
 * When an event takes place, as a Verbindung writes it (PRD 007), in the
 * instance's time zone. The app shows the same texts through
 * features/events/presentation/views/event-time.ts; the tests of both
 * share their cases (ADR 038).
 */
final class EventTime
{
    /** By the number of the weekday, from 0 for Sunday. */
    private const array WEEKDAYS = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];

    private function __construct() {}

    /**
     * Such as "Sa, 16.01.2027, 20 Uhr c.t. bis 23 Uhr", with the end day
     * when the event ends on another day.
     */
    public static function when(UpcomingEventView $event): string
    {
        $start = $event->startsAt->setTimezone(InstanceTimeZone::zone());
        $end = $event->endsAt->setTimezone(InstanceTimeZone::zone());
        $startDay = self::day($start);
        $endDay = self::day($end);
        if ($event->isAllDay) {
            return ($startDay === $endDay ? $startDay : "{$startDay} bis {$endDay}").', ganztägig';
        }

        return "{$startDay}, ".self::start($start).' bis '.($startDay === $endDay ? '' : "{$endDay}, ").self::end($end);
    }

    /**
     * The start for the datetime of a time element: with the offset of
     * the time zone, or only the day of an all-day event.
     */
    public static function machineReadable(UpcomingEventView $event): string
    {
        return $event->startsAt->setTimezone(InstanceTimeZone::zone())->format($event->isAllDay ? 'Y-m-d' : 'Y-m-d\TH:iP');
    }

    private static function day(\DateTimeImmutable $time): string
    {
        return self::WEEKDAYS[(int) $time->format('w')].', '.$time->format('d.m.Y');
    }

    /**
     * "20 Uhr s.t." on the full hour, "20 Uhr c.t." at a quarter past, or
     * else "19:30 Uhr".
     */
    private static function start(\DateTimeImmutable $time): string
    {
        return match ($time->format('i')) {
            '00' => $time->format('G').' Uhr s.t.',
            '15' => $time->format('G').' Uhr c.t.',
            default => $time->format('G:i').' Uhr',
        };
    }

    /**
     * Never with s.t. or c.t.; the last minute of a day is its end.
     */
    private static function end(\DateTimeImmutable $time): string
    {
        return match (true) {
            '23:59' === $time->format('G:i') => 'Tagesende',
            '00' === $time->format('i') => $time->format('G').' Uhr',
            default => $time->format('G:i').' Uhr',
        };
    }
}
