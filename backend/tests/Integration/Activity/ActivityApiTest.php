<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Activity;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\DatabaseLogSink;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Logging\PublicApi\LogEntry;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

/**
 * The technical log through the kernel (ADR 035). Every response is
 * checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class ActivityApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string CHANNEL_PREFIX = 'test:activity-api:';

    private TemporaryDirectory $data;

    private string $channel;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->channel = self::CHANNEL_PREFIX.bin2hex(random_bytes(8));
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
        $connection->executeStatement('DELETE FROM core_log WHERE channel LIKE ?', [self::CHANNEL_PREFIX.'%']);
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testAnAdministratorPagesThroughTheLogNewestFirst(): void
    {
        $entries = [];
        for ($index = 1; $index <= 52; ++$index) {
            $entries[] = $this->entry(0 === $index % 2 ? 'warning' : 'error', "Entry {$index}");
        }
        $entries[] = $this->entry('info', 'Below the minimum level');
        self::assertNull(new DatabaseLogSink($this->persistence)->write($entries));
        $token = $this->login();

        $first = self::body($this->call('v1/activity.log.list', ['minLevel' => 'warning', 'channel' => $this->channel], $token));
        self::assertIsList($first['entries']);
        self::assertCount(50, $first['entries']);
        self::assertIsArray($first['entries'][0]);
        self::assertSame(['Entry 52', 'warning', $this->channel], [$first['entries'][0]['message'], $first['entries'][0]['level'], $first['entries'][0]['channel']]);
        self::assertIsInt($first['next']);

        $second = self::body($this->call('v1/activity.log.list', ['minLevel' => 'warning', 'channel' => $this->channel, 'before' => $first['next']], $token));
        self::assertIsList($second['entries']);
        self::assertSame(['Entry 2', 'Entry 1'], array_map(static fn (mixed $entry): mixed => is_array($entry) ? $entry['message'] : null, $second['entries']));
        self::assertNull($second['next']);
    }

    public function testEntriesCarryTheirContextAsTextAndTheirActorsByName(): void
    {
        $anna = $this->persistence->connection()->fetchOne('SELECT id FROM access_user WHERE email = ?', [self::EMAIL]);
        self::assertIsString($anna);
        $deleted = 'b41e0000-0000-4000-8000-000000009a07';
        self::assertNull(new DatabaseLogSink($this->persistence)->write([
            $this->entry('warning', 'By the system'),
            $this->entry('warning', 'By a deleted user', $deleted),
            $this->entry('warning', 'By Anna', $anna, 'members.renamed', ['member' => 'm-1']),
        ]));

        $entries = self::body($this->call('v1/activity.log.list', ['minLevel' => 'warning', 'channel' => $this->channel], $this->login()))['entries'];

        self::assertIsList($entries);
        self::assertSame([
            ['By Anna', ['id' => $anna, 'name' => 'Anna'], 'members.renamed', "{\n  \"member\": \"m-1\"\n}"],
            ['By a deleted user', ['id' => $deleted, 'name' => null], null, null],
            ['By the system', null, null, null],
        ], array_map(static fn (mixed $entry): array => is_array($entry) ? [$entry['message'], $entry['actor'], $entry['event'], $entry['params']] : [], $entries));
        self::assertIsArray($entries[0]);
        self::assertSame("{\n  \"operation\": \"v1/members.get\"\n}", $entries[0]['context']);
    }

    public function testAnAdministratorListsTheChannels(): void
    {
        self::assertNull(new DatabaseLogSink($this->persistence)->write([$this->entry('warning', 'Entry')]));

        $channels = self::body($this->call('v1/activity.log.channels', [], $this->login()))['channels'];

        self::assertIsList($channels);
        self::assertContainsOnlyString($channels);
        self::assertContains($this->channel, $channels);
        self::assertSame(array_values(array_unique($channels)), $channels);
    }

    public function testListingTheChannelsNeedsThePermission(): void
    {
        self::assertSame(401, $this->call('v1/activity.log.channels')->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/activity.log.channels', [], $token)->status);
    }

    public function testReadingTheLogNeedsThePermission(): void
    {
        self::assertSame(401, $this->call('v1/activity.log.list', ['minLevel' => 'info'])->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/activity.log.list', ['minLevel' => 'info'], $token)->status);
    }

    public function testAnInvalidFilterIsABadRequest(): void
    {
        self::assertSame(400, $this->call('v1/activity.log.list', ['minLevel' => 'fatal'], $this->login())->status);
    }

    /**
     * @param array<string, mixed> $params
     */
    private function entry(string $level, string $message, ?string $actor = null, ?string $event = null, array $params = []): LogEntry
    {
        return new LogEntry(
            new \DateTimeImmutable(),
            $level,
            $this->channel,
            $message,
            ['operation' => 'v1/members.get'],
            $event,
            $params,
            $actor,
            str_repeat('0', 32),
            new \DateTimeImmutable('+90 days'),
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
}
