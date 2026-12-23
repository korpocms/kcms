<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Internal;

use Kcms\Features\System\Domain\Model\CheckRun;

/**
 * Merges the judged hours of a check into runs (ADR 045): neighbouring
 * hours with the same result form one run. An hour that is not judged
 * ends the run before it.
 */
final class CheckRuns
{
    private const int HOUR_SECONDS = 3600;

    /**
     * @param array<int, bool> $passedByHour whether each judged hour passed, keyed by the Unix time of its start
     *
     * @return list<CheckRun> in time order
     */
    public static function of(array $passedByHour): array
    {
        ksort($passedByHour);

        /** @var list<array{int, int, bool}> $runs start, end, and result of each run */
        $runs = [];
        foreach ($passedByHour as $hour => $passed) {
            $last = array_key_last($runs);
            if (null !== $last && $runs[$last][1] === $hour && $runs[$last][2] === $passed) {
                $runs[$last][1] += self::HOUR_SECONDS;
            } else {
                $runs[] = [$hour, $hour + self::HOUR_SECONDS, $passed];
            }
        }

        return array_map(static fn (array $run): CheckRun => self::run(...$run), $runs);
    }

    private static function run(int $from, int $to, bool $passed): CheckRun
    {
        $utc = new \DateTimeZone('UTC');

        return new CheckRun(
            \DateTimeImmutable::createFromTimestamp($from)->setTimezone($utc),
            \DateTimeImmutable::createFromTimestamp($to)->setTimezone($utc),
            $passed,
        );
    }
}
