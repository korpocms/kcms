<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Logging;

use Kcms\Core\Logging\PublicApi\CreateLogQueryFailure;
use Kcms\Core\Logging\PublicApi\LogQuery;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LogQueryTest extends TestCase
{
    /**
     * @param list<string> $levels
     */
    #[DataProvider('minimumLevels')]
    public function testTheMinimumLevelIncludesEveryMoreSevereLevel(string $minLevel, array $levels): void
    {
        $query = LogQuery::create($minLevel, null, null, null, null, null, 50);

        self::assertInstanceOf(LogQuery::class, $query);
        self::assertSame($levels, $query->levels);
    }

    /**
     * @return iterable<string, array{string, list<string>}>
     */
    public static function minimumLevels(): iterable
    {
        yield 'emergency' => ['emergency', ['emergency']];

        yield 'warning' => ['warning', ['emergency', 'alert', 'critical', 'error', 'warning']];

        yield 'debug' => ['debug', ['emergency', 'alert', 'critical', 'error', 'warning', 'notice', 'info', 'debug']];
    }

    public function testTheFiltersAreKept(): void
    {
        $from = new \DateTimeImmutable('2026-12-15T10:00:00+00:00');
        $to = new \DateTimeImmutable('2026-12-22T10:00:00+00:00');
        $query = LogQuery::create('error', 'http', $from, $to, str_repeat('a', 32), 42, 51);

        self::assertInstanceOf(LogQuery::class, $query);
        self::assertSame(['http', $from, $to, str_repeat('a', 32), 42, 51], [$query->channel, $query->from, $query->to, $query->correlation, $query->before, $query->limit]);
    }

    public function testAnUnknownLevelIsRefused(): void
    {
        self::assertSame(CreateLogQueryFailure::UnknownLevel, LogQuery::create('fatal', null, null, null, null, null, 50));
        self::assertSame(CreateLogQueryFailure::UnknownLevel, LogQuery::create('WARNING', null, null, null, null, null, 50));
    }

    public function testALimitBelowOneIsRefused(): void
    {
        self::assertSame(CreateLogQueryFailure::LimitTooSmall, LogQuery::create('info', null, null, null, null, null, 0));
    }
}
