<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * The most requests running at the same time (ADR 045), computed
 * afterwards from their start and end times by a sweep over both.
 */
final class ParallelPeak
{
    /**
     * The highest number of overlapping intervals inside [from, to).
     * Each interval [start, end) is clipped to the range first. A request
     * runs from its start up to, but not including, its end, so one that
     * ends when another starts does not overlap it. A request measured
     * with 0 ms still ran: it counts as 1 ms.
     *
     * @param list<array{int, int}> $intervalsMs start and end of each request in Unix milliseconds
     * @param int                   $fromMs      the first millisecond of the range
     * @param int                   $toMs        the first millisecond after the range
     */
    public static function of(array $intervalsMs, int $fromMs, int $toMs): int
    {
        $events = [];
        foreach ($intervalsMs as [$start, $end]) {
            $end = min(max($end, $start + 1), $toMs);
            $start = max($start, $fromMs);
            if ($start >= $end) {
                continue;
            }
            $events[] = [$start, 1];
            $events[] = [$end, -1];
        }
        // At the same time an end sorts before a start, so touching
        // requests are not counted together.
        usort($events, static fn (array $a, array $b): int => [$a[0], $a[1]] <=> [$b[0], $b[1]]);

        $running = 0;
        $peak = 0;
        foreach ($events as [, $change]) {
            $running += $change;
            $peak = max($peak, $running);
        }

        return $peak;
    }
}
