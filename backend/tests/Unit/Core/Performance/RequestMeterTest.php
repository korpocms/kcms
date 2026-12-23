<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Performance\PublicApi\RequestMeter;
use Kcms\Core\Performance\PublicApi\RequestStart;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RequestMeterTest extends TestCase
{
    public function testItMeasuresFromTheStartUntilTheClocksNow(): void
    {
        $meter = new RequestMeter(self::clockAt('2026-12-23T14:00:00.250+00:00'));
        $meter->start(new RequestStart(1_798_034_400.0651));
        $meter->addQuery(40_000_000);
        $meter->addQuery(21_600_000);

        $measurement = $meter->finish('v1/omnisearch.query', 200);

        self::assertSame('v1/omnisearch.query', $measurement->operation);
        self::assertSame(200, $measurement->status);
        self::assertSame(1_798_034_400_065, $measurement->startedAtMs);
        self::assertSame(185, $measurement->durationMs, '250 ms - 65.1 ms, rounded.');
        self::assertSame(62, $measurement->databaseMs, '61.6 ms, rounded.');
        self::assertSame(2, $measurement->queries);
        self::assertSame(intdiv(memory_get_peak_usage(true), 1024), $measurement->peakMemoryKb);
    }

    public function testAStartForgetsTheQueriesOfTheRequestBefore(): void
    {
        $meter = new RequestMeter(self::clockAt('2026-12-23T14:00:01+00:00'));
        $meter->start(new RequestStart(1_798_034_400.0));
        $meter->addQuery(5_000_000);
        $meter->finish('page', 200);

        $meter->start(new RequestStart(1_798_034_400.5));
        $measurement = $meter->finish('page', 200);

        self::assertSame(0, $measurement->queries);
        self::assertSame(0, $measurement->databaseMs);
        self::assertSame(500, $measurement->durationMs);
    }

    public function testAClockBeforeTheStartGivesNoNegativeDuration(): void
    {
        $meter = new RequestMeter(self::clockAt('2026-12-23T14:00:00+00:00'));
        $meter->start(new RequestStart(1_798_034_401.0));

        self::assertSame(0, $meter->finish('page', 200)->durationMs);
    }

    public function testFinishingWithoutAStartIsABug(): void
    {
        $this->expectException(Unrecoverable::class);

        new RequestMeter(self::clockAt('2026-12-23T14:00:00+00:00'))->finish('page', 200);
    }

    private static function clockAt(string $time): Clock
    {
        return new readonly class(new \DateTimeImmutable($time)) implements Clock {
            public function __construct(private \DateTimeImmutable $now) {}

            public function now(): \DateTimeImmutable
            {
                return $this->now;
            }
        };
    }
}
