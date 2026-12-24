<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Fakes;

use Kcms\Core\Performance\PublicApi\AggregateReader;
use Kcms\Core\Performance\PublicApi\CheckMarker;
use Kcms\Core\Performance\PublicApi\CheckStore;
use Kcms\Core\Performance\PublicApi\HourlyAggregate;
use Kcms\Core\Performance\PublicApi\MarkCheckedFailure;
use Kcms\Core\Performance\PublicApi\ReadAggregatesFailure;
use Kcms\Core\Performance\PublicApi\SavePeakFailure;

/**
 * The performance figures and the check state in memory. It records the
 * hours read and calls a hook on each read, such as to advance a clock.
 */
final class InMemoryPerformanceStore implements AggregateReader, CheckStore
{
    /** @var list<string> the start of each hour read, as HOUR_KEY_FORMAT */
    public array $hoursRead = [];

    /** @var array<string, int> */
    public array $peaks = [];

    public ?ReadAggregatesFailure $readFailure = null;

    /** @var null|\Closure(): void */
    public ?\Closure $onRead = null;

    /**
     * @param list<HourlyAggregate> $aggregates
     */
    public function __construct(
        public array $aggregates = [],
        public ?\DateTimeImmutable $checkedUntil = null,
    ) {}

    public function hours(\DateTimeImmutable $from, \DateTimeImmutable $to): array|ReadAggregatesFailure
    {
        $this->hoursRead[] = $from->format(self::HOUR_KEY_FORMAT);
        if (null !== $this->onRead) {
            ($this->onRead)();
        }
        if (null !== $this->readFailure) {
            return $this->readFailure;
        }

        return array_values(array_filter(
            $this->aggregates,
            static fn (HourlyAggregate $aggregate): bool => $aggregate->hour >= $from && $aggregate->hour < $to,
        ));
    }

    public function peaks(\DateTimeImmutable $from, \DateTimeImmutable $to): array
    {
        return array_filter(
            $this->peaks,
            static fn (string $hour): bool => $hour >= $from->format(self::HOUR_KEY_FORMAT) && $hour < $to->format(self::HOUR_KEY_FORMAT),
            ARRAY_FILTER_USE_KEY,
        );
    }

    public function checkedUntil(): CheckMarker
    {
        return new CheckMarker($this->checkedUntil);
    }

    public function savePeak(\DateTimeImmutable $hour, int $parallelMax): ?SavePeakFailure
    {
        $this->peaks[$hour->format(self::HOUR_KEY_FORMAT)] = $parallelMax;

        return null;
    }

    public function markChecked(\DateTimeImmutable $hour): ?MarkCheckedFailure
    {
        $this->checkedUntil = $hour;

        return null;
    }
}
