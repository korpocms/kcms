<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Database;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Logging\PublicApi\ActivityEvent;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\LogSink;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class DatabaseLogSinkTest extends DatabaseTestCase
{
    private ?string $correlation = null;

    protected function setUp(): void
    {
        parent::setUp();
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
    }

    protected function tearDown(): void
    {
        if (null !== $this->correlation) {
            $this->persistence->connection()->delete(DatabaseLogSink::TABLE, ['correlation' => $this->correlation]);
        }
        parent::tearDown();
    }

    public function testTheLogIsFlushedIntoTheLogTable(): void
    {
        $fallback = new FailingSink();
        $log = new Log(new SystemClock(), new DatabaseLogSink($this->persistence), $fallback, retentionDays: 90);
        $this->correlation = $log->correlationId();
        $log->setActor('3f1c2a9e-0000-4000-8000-000000000001');
        $log->channel('http')->info('API request handled', ['operation' => 'v1/members.get', 'status' => 200, 'password' => 'never stored']);
        $log->channel('packages')->activity(IntegrationActivity::PluginEnabled, ['pluginId' => 'gallery']);

        // A transaction left open by the request must not take the entries with it.
        $this->persistence->connection()->beginTransaction();
        $log->flush();

        $rows = $this->persistence->connection()->fetchAllAssociative(
            'SELECT level, channel, message, context, event, params, actor, correlation, TIMESTAMPDIFF(DAY, time, expires_at) AS retention FROM core_log WHERE correlation = ? ORDER BY id',
            [$this->correlation],
        );

        self::assertCount(2, $rows);
        self::assertSame(['info', 'http', 'API request handled'], [$rows[0]['level'], $rows[0]['channel'], $rows[0]['message']]);
        self::assertSame(['operation' => 'v1/members.get', 'password' => '[redacted]', 'status' => 200], self::json($rows[0]['context']));
        self::assertNull($rows[0]['event']);
        self::assertSame(['plugin.enabled', ['pluginId' => 'gallery']], [$rows[1]['event'], self::json($rows[1]['params'])]);
        self::assertSame('3f1c2a9e-0000-4000-8000-000000000001', $rows[1]['actor']);
        self::assertEquals(90, $rows[0]['retention']);
    }

    /**
     * The decoded JSON column with its keys sorted: MySQL stores JSON in
     * its own key order, MariaDB keeps the text as written.
     */
    private static function json(mixed $column): mixed
    {
        self::assertIsString($column);

        return self::sortKeys(json_decode($column, true));
    }

    private static function sortKeys(mixed $value): mixed
    {
        if (!is_array($value)) {
            return $value;
        }
        $value = array_map(self::sortKeys(...), $value);
        if (!array_is_list($value)) {
            ksort($value);
        }

        return $value;
    }
}

enum IntegrationActivity: string implements ActivityEvent
{
    case PluginEnabled = 'plugin.enabled';
}

final class FailingSink implements LogSink
{
    public function write(array $entries): void
    {
        throw new \LogicException(sprintf('The fallback received %d entries: %s', count($entries), implode(', ', array_map(static fn (LogEntry $entry): string => $entry->message.' '.json_encode($entry->context), $entries))));
    }
}
