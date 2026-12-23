<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The range of the Health page (ADR 045): whole UTC hours, from its
 * first hour up to the first hour no longer in it, at most 90 days.
 */
final readonly class HealthRange
{
    public const int MAX_DAYS = 90;

    private const int HOUR_SECONDS = 3600;

    private function __construct(
        public \DateTimeImmutable $from,
        public \DateTimeImmutable $to,
    ) {}

    /**
     * @param string $from the first hour, a date and time in RFC 3339 form
     * @param string $to   the first hour no longer in the range, in the same form
     */
    #[\NoDiscard]
    public static function of(string $from, string $to): HealthRangeRejected|self
    {
        $problems = [];
        $start = self::hour($from);
        if (null === $start) {
            $problems[] = false === self::time($from) ? HealthRangeProblem::FromInvalid : HealthRangeProblem::FromNotWholeHour;
        }
        $end = self::hour($to);
        if (null === $end) {
            $problems[] = false === self::time($to) ? HealthRangeProblem::ToInvalid : HealthRangeProblem::ToNotWholeHour;
        }
        if (null !== $start && null !== $end) {
            if ($end <= $start) {
                $problems[] = HealthRangeProblem::ToNotAfterFrom;
            } elseif ($end->getTimestamp() - $start->getTimestamp() > self::MAX_DAYS * 24 * self::HOUR_SECONDS) {
                $problems[] = HealthRangeProblem::TooLong;
            }
        }
        if (null === $start || null === $end || [] !== $problems) {
            return new HealthRangeRejected($problems);
        }

        return new self($start, $end);
    }

    /**
     * The time in UTC if it is the start of an hour there.
     */
    private static function hour(string $timestamp): ?\DateTimeImmutable
    {
        $time = self::time($timestamp);
        if (false === $time || 0 !== $time->getTimestamp() % self::HOUR_SECONDS || 0 !== (int) $time->format('u')) {
            return null;
        }

        return $time->setTimezone(new \DateTimeZone('UTC'));
    }

    private static function time(string $timestamp): \DateTimeImmutable|false
    {
        foreach (['!Y-m-d\TH:i:sP', '!Y-m-d\TH:i:s.uP'] as $format) {
            $time = \DateTimeImmutable::createFromFormat($format, strtoupper($timestamp));
            if (false !== $time) {
                return $time;
            }
        }

        return false;
    }
}
