<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Internal;

use Kcms\Core\Clock\PublicApi\InstanceTimeZone;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Chargieren\Domain\Model\ChargierenDate;

/**
 * The days and times of a Chargiertermin in the instance's time zone.
 */
final class Calendar
{
    private function __construct() {}

    /**
     * The day of the date, in the form YYYY-MM-DD.
     */
    public static function day(ChargierenDate $date): string
    {
        return $date->isAllDay ? $date->startsAt->format('Y-m-d') : self::dayOf($date->startsAt);
    }

    /**
     * When the date starts, in UTC; an all-day date at midnight of its day.
     */
    public static function startsAt(ChargierenDate $date): \DateTimeImmutable
    {
        return $date->isAllDay ? self::midnight(self::day($date), InstanceTimeZone::zone()) : $date->startsAt;
    }

    /**
     * When the date ends, in UTC: one second before the midnight that ends
     * its day, for an all-day date at midnight of its only day, as for
     * events.
     */
    public static function endsAt(ChargierenDate $date): \DateTimeImmutable
    {
        if ($date->isAllDay) {
            return self::startsAt($date);
        }
        $local = $date->startsAt->setTimezone(InstanceTimeZone::zone());

        return $local->setTime(23, 59, 59)->setTimezone(new \DateTimeZone('UTC'));
    }

    /**
     * The day of the time, in the form YYYY-MM-DD.
     */
    public static function dayOf(\DateTimeImmutable $time): string
    {
        return $time->setTimezone(InstanceTimeZone::zone())->format('Y-m-d');
    }

    /**
     * Midnight of the day, in the form YYYY-MM-DD, in the zone as UTC time.
     */
    public static function midnight(string $day, \DateTimeZone $zone): \DateTimeImmutable
    {
        $midnight = \DateTimeImmutable::createFromFormat('!Y-m-d', $day, $zone);
        if (false === $midnight) {
            throw new Unrecoverable("the day {$day} has the form YYYY-MM-DD: it was formatted that way");
        }

        return $midnight->setTimezone(new \DateTimeZone('UTC'));
    }
}
