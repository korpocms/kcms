<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Logging;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Logging\PublicApi\ActivityEvent;
use Kcms\Core\Logging\PublicApi\FallbackLogSink;
use Kcms\Core\Logging\PublicApi\Log;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Logging\PublicApi\LogSink;
use Kcms\Core\Logging\PublicApi\WriteLogFailure;
use Kcms\Core\Result\PublicApi\Failure;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LogTest extends TestCase
{
    private MemorySink $sink;

    private MemoryFallbackSink $fallback;

    protected function setUp(): void
    {
        $this->sink = new MemorySink();
        $this->fallback = new MemoryFallbackSink();
    }

    public function testEntriesAreWrittenInOneBatchWhenFlushed(): void
    {
        $log = $this->log();
        $log->channel('http')->info('API request handled', ['status' => 200]);
        $log->channel('database')->warning('Slow query', ['milliseconds' => 1200]);

        $batchesBeforeFlush = $this->sink->batchCount();

        $log->flush();
        $log->flush();

        self::assertSame(0, $batchesBeforeFlush);
        self::assertSame(1, $this->sink->batchCount());
        [$first, $second] = $this->sink->batches[0];
        self::assertSame(['info', 'http', 'API request handled', ['status' => 200]], [$first->level, $first->channel, $first->message, $first->context]);
        self::assertSame(['warning', 'database'], [$second->level, $second->channel]);
        self::assertSame('2026-12-21T10:00:00+00:00', $first->time->format(DATE_ATOM));
        self::assertSame('2027-03-21T10:00:00+00:00', $first->expiresAt->format(DATE_ATOM));
        self::assertSame($log->correlationId(), $first->correlation);
        self::assertSame('c0ffee', $second->correlation);
    }

    public function testAnOpenedLogHasARandomCorrelationId(): void
    {
        $log = Log::open(new FixedClock(), $this->sink, $this->fallback);
        $other = Log::open(new FixedClock(), $this->sink, $this->fallback);

        self::assertInstanceOf(Log::class, $log);
        self::assertInstanceOf(Log::class, $other);
        self::assertMatchesRegularExpression('/^[0-9a-f]{32}$/', $log->correlationId());
        self::assertNotSame($log->correlationId(), $other->correlationId());
    }

    public function testDebugEntriesAreStoredOnlyInDebugMode(): void
    {
        $log = $this->log();
        $log->channel('http')->debug('Details');
        $log->flush();

        $debugLog = $this->log(debug: true);
        $debugLog->channel('http')->debug('Details');
        $debugLog->flush();

        self::assertCount(1, $this->sink->batches);
        self::assertSame('debug', $this->sink->batches[0][0]->level);
    }

    public function testMessagesAreStoredWithoutInterpolation(): void
    {
        $log = $this->log();
        $log->channel('access')->notice('Login failed for {user}', ['user' => 'u-1']);
        $log->channel('access')->notice(str_repeat('x', 300));
        $log->flush();

        self::assertSame('Login failed for {user}', $this->sink->batches[0][0]->message);
        self::assertSame(255, strlen($this->sink->batches[0][1]->message));
    }

    public function testSecretsInTheContextAreRedacted(): void
    {
        $log = $this->log();
        $log->channel('access')->info('Session created', [
            'userId' => 'u-1',
            'password' => 'hunter22hunter22',
            'sessionToken' => 'abc',
            'request' => ['headers' => ['Authorization' => 'Bearer x', 'Cookie' => '__Host-kcms-session=abc', 'Accept' => 'application/json']],
            'setupCode' => '123456',
            'apiKey' => 'k',
        ]);
        $log->flush();

        self::assertSame([
            'userId' => 'u-1',
            'password' => '[redacted]',
            'sessionToken' => '[redacted]',
            'request' => ['headers' => ['Authorization' => '[redacted]', 'Cookie' => '[redacted]', 'Accept' => 'application/json']],
            'setupCode' => '[redacted]',
            'apiKey' => '[redacted]',
        ], $this->sink->batches[0][0]->context);
    }

    public function testExceptionsAreReducedToClassMessageAndTraceWithoutArguments(): void
    {
        $log = $this->log();
        $log->channel('http')->error('API request failed', ['exception' => self::failingCall('secret-argument')]);
        $log->flush();

        $exception = $this->sink->batches[0][0]->context['exception'];
        self::assertIsArray($exception);
        self::assertSame(\RuntimeException::class, $exception['class']);
        self::assertSame('Outer failure', $exception['message']);
        self::assertIsArray($exception['previous']);
        self::assertSame(\LogicException::class, $exception['previous']['class']);
        self::assertIsList($exception['trace']);
        self::assertStringNotContainsString('secret-argument', (string) json_encode($exception));
        self::assertStringContainsString('failingCall()', (string) json_encode($exception['previous']['trace']));
    }

    public function testObjectsAreReducedToTheirClass(): void
    {
        $log = $this->log();
        $log->channel('http')->info('Values', [
            'object' => new class implements \Stringable {
                public function __toString(): string
                {
                    return 'anna@example.org';
                }
            },
            'date' => new \DateTimeImmutable('2026-01-02T03:04:05+00:00'),
            'event' => TestActivity::PluginEnabled,
            'infinite' => INF,
        ]);
        $log->flush();

        $context = $this->sink->batches[0][0]->context;
        self::assertIsArray($context['object']);
        self::assertArrayHasKey('object', $context['object']);
        self::assertStringNotContainsString('anna', (string) json_encode($context));
        self::assertSame('2026-01-02T03:04:05+00:00', $context['date']);
        self::assertSame('plugin.enabled', $context['event']);
        self::assertSame('INF', $context['infinite']);
    }

    public function testFailuresBecomeTheirTypeWithCaseOrFields(): void
    {
        $log = $this->log();
        $log->channel('packages')->warning('Update check failed', ['failure' => TestFailure::SourceUnreachable]);
        $log->channel('access')->notice('Login throttled', ['failure' => new TestThrottled(
            new \DateTimeImmutable('2026-01-02T03:04:05+00:00'),
            3,
            [TestReason::TooManyAttempts, TestReason::NewDevice],
            TestReason::TooManyAttempts,
            'secret-token',
        )]);
        $log->flush();

        [$enum, $class] = $this->sink->batches[0];
        self::assertSame(['failure' => ['type' => TestFailure::class, 'case' => 'SourceUnreachable']], $enum->context);
        self::assertSame(['failure' => [
            'type' => TestThrottled::class,
            'fields' => [
                'retryAt' => '2026-01-02T03:04:05+00:00',
                'attempts' => 3,
                'reasons' => ['TooManyAttempts', 'NewDevice'],
                'reason' => 'TooManyAttempts',
                'token' => '[redacted]',
            ],
        ]], $class->context);
    }

    public function testActivityEventsCarryTheirCodeParametersAndActor(): void
    {
        $log = $this->log();
        $log->setActor('user-7');
        $log->channel('packages')->activity(TestActivity::PluginEnabled, ['pluginId' => 'gallery']);
        $log->flush();

        $entry = $this->sink->batches[0][0];
        self::assertSame('plugin.enabled', $entry->event);
        self::assertSame(['pluginId' => 'gallery'], $entry->params);
        self::assertSame('user-7', $entry->actor);
        self::assertSame('info', $entry->level);
    }

    public function testEntriesGoToTheFallbackWhenTheSinkFails(): void
    {
        $this->sink->fail = true;
        $log = $this->log();
        $log->channel('http')->info('API request handled');
        $log->flush();

        self::assertCount(1, $this->fallback->batches);
        [$entry, $failure] = $this->fallback->batches[0];
        self::assertSame('API request handled', $entry->message);
        self::assertSame(['error', 'logging', 'Log sink failed'], [$failure->level, $failure->channel, $failure->message]);
        self::assertSame(['failure' => ['type' => WriteLogFailure::class, 'case' => 'StoreUnreachable']], $failure->context);
    }

    public function testEntriesGoToTheFallbackWhenTheSinkCrashes(): void
    {
        $this->sink->crash = true;
        $log = $this->log();
        $log->channel('http')->info('API request handled');

        try {
            $log->flush();
            self::fail('The log must not catch a bug.');
        } catch (Unrecoverable) {
        }

        self::assertCount(1, $this->fallback->batches);
        [$entry, $crash] = $this->fallback->batches[0];
        self::assertSame('API request handled', $entry->message);
        self::assertSame(['error', 'logging', 'Log sink crashed'], [$crash->level, $crash->channel, $crash->message]);
    }

    public function testEntriesGoToTheFallbackWithoutASink(): void
    {
        $log = new Log(new FixedClock(), null, $this->fallback, 'c0ffee');
        $log->channel('installation')->info('Setup started');
        $log->flush();

        self::assertCount(1, $this->fallback->batches);
    }

    public function testARunawayLoopIsCutOff(): void
    {
        $log = $this->log();
        for ($i = 0; $i < 1005; ++$i) {
            $log->channel('loop')->info('Iteration');
        }
        $log->flush();

        $batch = $this->sink->batches[0];
        self::assertCount(1001, $batch);
        self::assertSame('Log entries dropped', $batch[1000]->message);
        self::assertSame(['count' => 5], $batch[1000]->context);
    }

    public function testUnknownLevelsAreBugs(): void
    {
        $this->expectException(Unrecoverable::class);

        $this->log()->channel('http')->log('loud', 'Message');
    }

    public function testChannelNamesAreValidated(): void
    {
        self::assertSame('plugin:gallery', $this->log()->channel('plugin:gallery')->channel);

        $this->expectException(Unrecoverable::class);
        $this->log()->channel('Not a channel');
    }

    private function log(bool $debug = false): Log
    {
        return new Log(new FixedClock(), $this->sink, $this->fallback, 'c0ffee', $debug, 90);
    }

    private static function failingCall(string $argument): \RuntimeException
    {
        try {
            throw new \LogicException('Inner failure '.strlen($argument));
        } catch (\LogicException $inner) {
            return new \RuntimeException('Outer failure', 0, $inner);
        }
    }
}

enum TestActivity: string implements ActivityEvent
{
    case PluginEnabled = 'plugin.enabled';
}

enum TestFailure implements Failure
{
    case SourceUnreachable;
}

enum TestReason: string
{
    case TooManyAttempts = 'too-many-attempts';
    case NewDevice = 'new-device';
}

final readonly class TestThrottled implements Failure
{
    /**
     * @param list<TestReason> $reasons
     */
    public function __construct(
        public \DateTimeImmutable $retryAt,
        public int $attempts,
        public array $reasons,
        public TestReason $reason,
        public string $token,
    ) {}
}

final class FixedClock implements Clock
{
    public function now(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('2026-12-21T10:00:00+00:00');
    }
}

final class MemorySink implements LogSink
{
    /** @var list<list<LogEntry>> */
    public array $batches = [];

    public bool $fail = false;

    public bool $crash = false;

    public function batchCount(): int
    {
        return count($this->batches);
    }

    public function write(array $entries): ?WriteLogFailure
    {
        if ($this->crash) {
            throw new Unrecoverable('the test sink has a bug');
        }
        if ($this->fail) {
            return WriteLogFailure::StoreUnreachable;
        }
        $this->batches[] = $entries;

        return null;
    }
}

final class MemoryFallbackSink implements FallbackLogSink
{
    /** @var list<list<LogEntry>> */
    public array $batches = [];

    public function write(array $entries): void
    {
        $this->batches[] = $entries;
    }
}
