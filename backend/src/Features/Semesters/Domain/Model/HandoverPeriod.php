<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * The days around the turn of the semester in which outgoing and
 * incoming office holders both keep the permissions of their position
 * (PRD 005). It widens the semester's hard boundaries into soft ones:
 * from its start minus the period until the next start plus the period.
 */
final readonly class HandoverPeriod
{
    /** The period of a new installation: 4 weeks. */
    public const int DEFAULT_DAYS = 28;

    public const int MIN_DAYS = 0;

    public const int MAX_DAYS = 90;

    private function __construct(public int $days) {}

    #[\NoDiscard]
    public static function parse(int $days): ParseHandoverPeriodFailure|self
    {
        if ($days < self::MIN_DAYS || $days > self::MAX_DAYS) {
            return ParseHandoverPeriodFailure::OutOfRange;
        }

        return new self($days);
    }

    /**
     * The days whose semesters grant their positions on the day: a
     * semester grants them on the day when its hard boundaries share a
     * day with the range, since start − period ≤ day < next start + period
     * is the same as start ≤ day + period and next start > day − period.
     *
     * @param string $day in the form YYYY-MM-DD
     *
     * @return array{string, string} the first and the last day, in the form YYYY-MM-DD
     */
    public function around(string $day): array
    {
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $day, new \DateTimeZone('UTC'));
        if (false === $date || $date->format('Y-m-d') !== $day) {
            throw new Unrecoverable('the day of held positions is in the form YYYY-MM-DD: callers format it from the clock');
        }

        // setDate() carries the days over into the months and years.
        [$year, $month, $dayOfMonth] = array_map(intval(...), explode('-', $day));

        return [
            $date->setDate($year, $month, $dayOfMonth - $this->days)->format('Y-m-d'),
            $date->setDate($year, $month, $dayOfMonth + $this->days)->format('Y-m-d'),
        ];
    }
}
