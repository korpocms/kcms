<?php

declare(strict_types=1);

namespace Kcms\Core\Clock\PublicApi;

/**
 * The time zone of the instance (ADR 038). Times are stored in UTC;
 * everything that turns them into dates and times of day uses this zone.
 */
final class InstanceTimeZone
{
    // ponytail: a constant until the system setting exists (ADR 038), which replaces this one place.
    public const string NAME = 'Europe/Berlin';

    private function __construct() {}

    public static function zone(): \DateTimeZone
    {
        return new \DateTimeZone(self::NAME);
    }
}
