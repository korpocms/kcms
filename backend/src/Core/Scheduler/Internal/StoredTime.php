<?php

declare(strict_types=1);

namespace Kcms\Core\Scheduler\Internal;

/**
 * Converts Unix timestamps to and from the UTC DATETIME columns of the
 * scheduler tables.
 */
final class StoredTime
{
    private const string FORMAT = 'Y-m-d H:i:s';

    private function __construct() {}

    public static function toStored(int $timestamp): string
    {
        return gmdate(self::FORMAT, $timestamp);
    }

    #[\NoDiscard]
    public static function fromStored(mixed $value): int|ParseStoredTimeFailure
    {
        $time = is_string($value) ? \DateTimeImmutable::createFromFormat(self::FORMAT, $value, new \DateTimeZone('UTC')) : false;
        if (false === $time) {
            return ParseStoredTimeFailure::Malformed;
        }

        return $time->getTimestamp();
    }
}
