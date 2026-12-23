<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\System\Domain\Internal;

use Kcms\Features\System\Domain\Internal\SlowestRequests;
use Kcms\Features\System\Domain\Model\SlowEntry;
use Kcms\Tests\Unit\Features\System\Fakes\InMemoryRequestLog;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The slowest requests of the Health page of ADR 045.
 *
 * @internal
 *
 * @coversNothing
 */
final class SlowestRequestsTest extends TestCase
{
    public function testTheTwentySlowestOfTheNewestThousandAreKeptSlowestFirst(): void
    {
        $log = new InMemoryRequestLog();
        $start = new \DateTimeImmutable('2026-12-23 08:00:00', new \DateTimeZone('UTC'));
        // The oldest entry lies beyond the newest 1,000.
        $log->add(self::context(99_000), $start);
        for ($index = 1; $index <= 1000; ++$index) {
            $log->add(self::context(1000 + $index), $start->modify("+{$index} seconds"));
        }
        $log->add(['operation' => 'page'], $start->modify('+2000 seconds'));

        $slowest = new SlowestRequests($log, new NullLogger())->read($start, $start->modify('+1 hour'), true);

        self::assertIsArray($slowest);
        self::assertSame(range(2000, 1981), array_map(static fn (SlowEntry $entry): int => $entry->durationMs, $slowest));
        self::assertSame(str_repeat('c', 32), $slowest[0]->correlation);
        self::assertSame(['v1/omnisearch.query', 120, 7, 200], [$slowest[0]->operation, $slowest[0]->databaseMs, $slowest[0]->queries, $slowest[0]->status]);
        self::assertSame([250, 250, 250, 250], array_map(static fn ($query): int => $query->limit, $log->queries));
        self::assertContains('warning', $log->queries[0]->levels);
        self::assertNotContains('info', $log->queries[0]->levels);
        self::assertSame('request', $log->queries[0]->channel);
    }

    public function testTheCorrelationIsLeftOutWhenTheCallerMayNotSeeIt(): void
    {
        $log = new InMemoryRequestLog();
        $time = new \DateTimeImmutable('2026-12-23 08:30:00', new \DateTimeZone('UTC'));
        $log->add(self::context(1500), $time);

        $slowest = new SlowestRequests($log, new NullLogger())->read($time->modify('-30 minutes'), $time->modify('+30 minutes'), false);

        self::assertIsArray($slowest);
        self::assertCount(1, $slowest);
        self::assertNull($slowest[0]->correlation);
    }

    /**
     * @return array<string, int|string>
     */
    private static function context(int $durationMs): array
    {
        return ['method' => 'POST', 'operation' => 'v1/omnisearch.query', 'status' => 200, 'startedAt' => 0, 'durationMs' => $durationMs, 'databaseMs' => 120, 'queries' => 7, 'peakMemoryKb' => 2048];
    }
}
