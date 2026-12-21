<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Database;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Logging\PublicApi\FallbackLogSink;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\WriteLogFailure;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class DatabaseLogSinkTest extends TestCase
{
    public function testAnUnreachableDatabaseSendsTheEntriesToTheFallback(): void
    {
        // Nothing listens on port 1, so connecting is refused at once.
        $persistence = new Persistence(ConfigurationFixtures::database('127.0.0.1', 1, 'kcms', 'kcms', 'secret'), sys_get_temp_dir(), developmentMode: true);
        $fallback = new class implements FallbackLogSink {
            /** @var list<LogEntry> */
            public array $entries = [];

            public function write(array $entries): void
            {
                array_push($this->entries, ...$entries);
            }
        };
        $log = new Log(new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-21T10:00:00+00:00');
            }
        }, new DatabaseLogSink($persistence), $fallback, correlationId: 'c0ffee');

        $log->channel('http')->info('API request handled');
        $log->flush();

        self::assertSame(['API request handled', 'Log sink failed'], array_map(static fn (LogEntry $entry): string => $entry->message, $fallback->entries));
        self::assertSame(['failure' => ['type' => WriteLogFailure::class, 'case' => 'StoreUnreachable']], $fallback->entries[1]->context);
    }
}
