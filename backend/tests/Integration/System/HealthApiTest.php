<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\System;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Database\PublicApi\DatabasePerformanceStore;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Core\Performance\PublicApi\RequestMeasurement;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

/**
 * The Health API of ADR 045 through the kernel, with figures in hours
 * of the year 2101, which no real request has. Every response is checked
 * against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class HealthApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string FROM = '2101-03-04T10:00:00Z';

    private const string TO = '2101-03-04T13:00:00Z';

    private TemporaryDirectory $data;

    /** @var list<Kernel> */
    private array $kernels = [];

    private string $operation;

    private string $correlation;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->operation = 'v1/test.health-'.bin2hex(random_bytes(6));
        $this->correlation = bin2hex(random_bytes(16));
        $this->data = new TemporaryDirectory();
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$this->correlation]);
        $connection->executeStatement('DELETE FROM performance_hourly WHERE hour >= ? AND hour < ?', ['2101-03-04 00:00:00', '2101-03-05 00:00:00']);
        $connection->executeStatement('DELETE FROM performance_peak WHERE hour >= ? AND hour < ?', ['2101-03-04 00:00:00', '2101-03-05 00:00:00']);
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testAnAdministratorReadsTheFiguresOfTheRange(): void
    {
        $store = new DatabasePerformanceStore($this->persistence, 90);
        // 10:00: six fast requests; 12:00: five, one of them a slow 503.
        foreach ([[10, 200, 40], [10, 200, 40], [10, 200, 40], [10, 200, 40], [10, 200, 40], [10, 200, 40], [12, 200, 80], [12, 200, 80], [12, 200, 80], [12, 200, 80], [12, 503, 1800]] as [$hour, $status, $durationMs]) {
            self::assertNull($store->add(new RequestMeasurement($this->operation, $status, self::ms("2101-03-04 {$hour}:10:00"), $durationMs, 10, 2, 2048)));
        }
        self::assertNull($store->savePeak(new \DateTimeImmutable('2101-03-04 10:00:00', new \DateTimeZone('UTC')), 3));
        self::assertNull(new DatabaseLogSink($this->persistence)->write([
            $this->requestEntry('warning', '2101-03-04 12:10:02', 1800),
            $this->requestEntry('info', '2101-03-04 12:11:00', 80),
            $this->requestEntry('warning', '2101-03-04 14:00:00', 2500),
        ]));

        $report = self::body($this->call('v1/system.health.get', ['from' => self::FROM, 'to' => self::TO], $this->login()));

        self::assertNull($report['workerLimit']);
        self::assertIsList($report['totals']);
        self::assertSame(['2101-03-04T10:00:00+00:00', '2101-03-04T12:00:00+00:00'], array_column($report['totals'], 'hour'), 'Only hours with requests appear.');
        self::assertSame([6, 5], array_column($report['totals'], 'requests'));
        self::assertSame([3, null], array_column($report['totals'], 'parallelPeak'));
        self::assertSame(['s2xx' => 4, 's3xx' => 0, 's4xx' => 0, 's5xx' => 1], self::list($report['totals'])[1]['status'] ?? null);

        $operations = array_values(array_filter(self::list($report['operations']), fn (array $operation): bool => $this->operation === $operation['key']));
        self::assertCount(1, $operations);
        self::assertSame([1000, 11, 1, 1800, 10, 2], [$operations[0]['budgetMs'], $operations[0]['requests'], $operations[0]['serverErrors'], $operations[0]['maxMs'], $operations[0]['databaseAvgMs'], $operations[0]['queriesAvg']], 'JSON writes 2.0 as 2.');

        $checks = self::list($report['checks']);
        self::assertSame(['check' => 'serverErrors', 'operation' => null, 'runs' => [
            ['from' => '2101-03-04T10:00:00+00:00', 'to' => '2101-03-04T11:00:00+00:00', 'state' => 'passed'],
            ['from' => '2101-03-04T12:00:00+00:00', 'to' => '2101-03-04T13:00:00+00:00', 'state' => 'failed'],
        ]], $checks[0]);
        self::assertContains(['check' => 'budget', 'operation' => $this->operation, 'runs' => [
            ['from' => '2101-03-04T10:00:00+00:00', 'to' => '2101-03-04T11:00:00+00:00', 'state' => 'passed'],
            ['from' => '2101-03-04T12:00:00+00:00', 'to' => '2101-03-04T13:00:00+00:00', 'state' => 'failed'],
        ]], $checks);

        self::assertSame([[
            'time' => '2101-03-04T12:10:02+00:00',
            'operation' => $this->operation,
            'durationMs' => 1800,
            'databaseMs' => 10,
            'queries' => 2,
            'status' => 503,
            'correlation' => $this->correlation,
        ]], $report['slowest'], 'Only warnings in the range count; an administrator also reads the technical log.');
    }

    public function testTheWorkerLimitIsSavedJudgedAndRemoved(): void
    {
        $store = new DatabasePerformanceStore($this->persistence, 90);
        self::assertNull($store->add(new RequestMeasurement($this->operation, 200, self::ms('2101-03-04 11:10:00'), 30, 0, 0, 1024)));
        self::assertNull($store->savePeak(new \DateTimeImmutable('2101-03-04 11:00:00', new \DateTimeZone('UTC')), 5));
        $token = $this->login();

        self::assertSame(['workerLimit' => 4], self::body($this->call('v1/system.health.workerLimit.save', ['workerLimit' => 4], $token)));
        self::assertSame(['workerLimit' => 4], require $this->data->path.'/config/performance.php');
        $report = self::body($this->call('v1/system.health.get', ['from' => self::FROM, 'to' => self::TO], $token));
        self::assertSame(4, $report['workerLimit']);
        $checks = self::list($report['checks']);
        self::assertSame(['check' => 'workerLimit', 'operation' => null, 'runs' => [
            ['from' => '2101-03-04T11:00:00+00:00', 'to' => '2101-03-04T12:00:00+00:00', 'state' => 'failed'],
        ]], end($checks));

        self::assertSame(['workerLimit' => null], self::body($this->call('v1/system.health.workerLimit.save', ['workerLimit' => null], $token)));
        self::assertFileDoesNotExist($this->data->path.'/config/performance.php');
        $report = self::body($this->call('v1/system.health.get', ['from' => self::FROM, 'to' => self::TO], $token));
        self::assertNull($report['workerLimit']);
        self::assertNotContains('workerLimit', array_column(self::list($report['checks']), 'check'));
    }

    public function testAWorkerLimitOutsideOneToSixtyFourIsABadRequest(): void
    {
        $token = $this->login();

        self::assertSame(400, $this->call('v1/system.health.workerLimit.save', ['workerLimit' => 0], $token)->status);
        self::assertSame(400, $this->call('v1/system.health.workerLimit.save', ['workerLimit' => 65], $token)->status);
    }

    public function testAnInvalidRangeIsABadRequestAtItsField(): void
    {
        $token = $this->login();

        $notWhole = $this->call('v1/system.health.get', ['from' => '2101-03-04T10:30:00Z', 'to' => self::TO], $token);
        self::assertSame(400, $notWhole->status);
        self::assertStringContainsString('/from', $notWhole->body);
        $tooLong = $this->call('v1/system.health.get', ['from' => '2100-12-01T00:00:00Z', 'to' => self::TO], $token);
        self::assertSame(400, $tooLong->status);
        self::assertStringContainsString('/to', $tooLong->body);
        self::assertSame(400, $this->call('v1/system.health.get', ['from' => self::TO, 'to' => self::FROM], $token)->status);
        self::assertSame(400, $this->call('v1/system.health.get', ['from' => 'today', 'to' => self::TO], $token)->status);
    }

    public function testTheHealthOperationsNeedTheirPermissions(): void
    {
        self::assertSame(401, $this->call('v1/system.health.get', ['from' => self::FROM, 'to' => self::TO])->status);
        self::assertSame(401, $this->call('v1/system.health.workerLimit.save', ['workerLimit' => 4])->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/system.health.get', ['from' => self::FROM, 'to' => self::TO], $token)->status);
        self::assertSame(403, $this->call('v1/system.health.workerLimit.save', ['workerLimit' => 4], $token)->status);
        self::assertFileDoesNotExist($this->data->path.'/config/performance.php');
    }

    private function requestEntry(string $level, string $time, int $durationMs): LogEntry
    {
        $time = new \DateTimeImmutable($time, new \DateTimeZone('UTC'));

        return new LogEntry(
            $time,
            $level,
            'request',
            'Request handled',
            ['method' => 'POST', 'operation' => $this->operation, 'status' => 1800 === $durationMs ? 503 : 200, 'startedAt' => $time->getTimestamp() * 1000 - $durationMs, 'durationMs' => $durationMs, 'databaseMs' => 10, 'queries' => 2, 'peakMemoryKb' => 2048],
            null,
            [],
            null,
            $this->correlation,
            $time->modify('+90 days'),
        );
    }

    private function login(): string
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $response->header('Set-Cookie') ?? '', $match));

        return $match[1];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body = [], ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), array_filter(getenv(), is_string(...)));
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
    }

    private static function ms(string $time): int
    {
        return new \DateTimeImmutable($time, new \DateTimeZone('UTC'))->getTimestamp() * 1000;
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        self::assertSame(200, $response->status, $response->body);
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }

    /**
     * @return list<array<mixed>>
     */
    private static function list(mixed $value): array
    {
        self::assertIsList($value);
        $items = [];
        foreach ($value as $item) {
            self::assertIsArray($item);
            $items[] = $item;
        }

        return $items;
    }
}
