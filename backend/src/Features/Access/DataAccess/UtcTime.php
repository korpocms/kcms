<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * Times are stored as UTC wall-clock values. Doctrine reads them back in
 * PHP's default time zone, so they are reinterpreted as UTC, whatever the
 * host configures.
 */
final class UtcTime
{
    private const string FORMAT = 'Y-m-d H:i:s';

    public static function toStored(\DateTimeImmutable $time): \DateTimeImmutable
    {
        return $time->setTimezone(new \DateTimeZone('UTC'));
    }

    public static function fromStored(\DateTimeImmutable $time): \DateTimeImmutable
    {
        try {
            return new \DateTimeImmutable($time->format(self::FORMAT), new \DateTimeZone('UTC'));
        } catch (\DateMalformedStringException $e) {
            throw new Unrecoverable('a date formatted as Y-m-d H:i:s always parses', $e);
        }
    }
}
