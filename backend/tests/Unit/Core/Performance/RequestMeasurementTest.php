<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Performance;

use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class RequestMeasurementTest extends TestCase
{
    public function testTheHourIsTheStartOfTheUtcHourOfTheStart(): void
    {
        // 2026-12-23 14:59:59.999 UTC
        $hour = self::measurement(startedAtMs: 1_798_037_999_999)->hour();

        self::assertSame('2026-12-23T14:00:00+00:00', $hour->format(\DATE_ATOM));
        self::assertSame('UTC', $hour->getTimezone()->getName());
        self::assertSame('2026-12-23T15:00:00+00:00', self::measurement(startedAtMs: 1_798_038_000_000)->hour()->format(\DATE_ATOM));
    }

    public function testTheStatusClassIsTheFirstDigit(): void
    {
        self::assertSame(2, self::measurement(status: 200)->statusClass());
        self::assertSame(3, self::measurement(status: 304)->statusClass());
        self::assertSame(4, self::measurement(status: 404)->statusClass());
        self::assertSame(5, self::measurement(status: 503)->statusClass());
    }

    public function testTheLogContextHoldsTheFiguresOnly(): void
    {
        self::assertSame(
            ['startedAt' => 1_798_037_999_999, 'durationMs' => 184, 'databaseMs' => 61, 'queries' => 14, 'peakMemoryKb' => 4096],
            self::measurement(startedAtMs: 1_798_037_999_999)->logContext(),
        );
    }

    private static function measurement(int $startedAtMs = 1_798_037_999_999, int $status = 200): RequestMeasurement
    {
        return new RequestMeasurement('v1/omnisearch.query', $status, $startedAtMs, 184, 61, 14, 4096);
    }
}
