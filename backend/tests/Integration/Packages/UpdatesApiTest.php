<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Packages;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Scheduler\PublicApi\Trigger;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\DataProvider;

/**
 * The operations v1/packages.updates through the kernel, on an
 * installation of version 0.1.0 whose update source does not answer. Every response is checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpdatesApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const array TABLES = ['packages_source', 'packages_update', 'core_scheduler_job'];

    private TemporaryDirectory $data;

    private ConfigurationStore $configuration;

    private string $release = '0.1.0';

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var array<string, list<array<string, mixed>>> */
    private array $setAside = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        foreach (self::TABLES as $table) {
            $this->setAside[$table] = $connection->fetchAllAssociative('SELECT * FROM '.$table);
            $connection->executeStatement('DELETE FROM '.$table);
        }
        $this->releaseSchedulerLock();
        $this->data = new TemporaryDirectory();
        $this->configuration = new ConfigurationStore($this->data->path.'/config');
        self::assertNull($this->configuration->write('installation', ['progress' => 'installed']));
        // Only the development release takes the database from the environment.
        self::assertNull($this->configuration->write('database', [
            'host' => (string) getenv('DB_HOST'),
            'port' => (int) (getenv('DB_PORT') ?: '3306'),
            'name' => (string) getenv('DB_NAME'),
            'user' => (string) getenv('DB_USER'),
            'password' => (string) getenv('DB_PASSWORD'),
        ]));
        self::assertNull($this->configuration->write('network', ['allowedPrivateHosts' => ['127.0.0.1:1']]));
        self::assertNull($this->configuration->write('repositories', ['sources' => [['url' => 'http://127.0.0.1:1/', 'repository' => 'kcms-test', 'rootPublicKey' => 'key', 'official' => true]]]));
        $access = $this->kernel()->access();
        self::assertNotNull($access);
        self::assertNull($access->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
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
        foreach ($this->setAside as $table => $rows) {
            $connection->executeStatement('DELETE FROM '.$table);
            foreach ($rows as $row) {
                $connection->insert($table, $row);
            }
        }
        $this->releaseSchedulerLock();
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testANewInstallationIsUpToDate(): void
    {
        self::assertSame(
            ['installedVersion' => '0.1.0', 'mode' => 'automatic', 'lastCheck' => null, 'lastCompleted' => null, 'update' => null],
            self::body($this->call('v1/packages.updates.get', token: $this->login())),
        );
    }

    public function testAnAdministratorReadsTheStateOfAFailedUpdate(): void
    {
        $token = $this->login();
        self::assertSame(200, $this->call('v1/packages.updates.get', token: $token)->status, 'The first read adds the configured source.');
        $connection = $this->persistence->connection();
        $connection->executeStatement("UPDATE packages_source SET checked_at = '2026-12-31 10:00:00', last_error = 'Request failed.'");
        $this->insertUpdate('u-1', '0.1.0', 'completed', null, [], null, '2026-12-01 08:00:00');
        $this->insertUpdate('u-2', '0.1.1', 'pending', 'migrate: No.', ['failedStep' => 'migrate', 'failedAt' => '2026-12-31T11:00:00+00:00'], '2026-12-31 12:00:00', '2026-12-31 11:00:01');

        $expected = [
            'installedVersion' => '0.1.0',
            'mode' => 'automatic',
            'lastCheck' => ['at' => '2026-12-31T10:00:00+00:00', 'failed' => true],
            'lastCompleted' => ['version' => '0.1.0', 'at' => '2026-12-01T08:00:00+00:00'],
            'update' => [
                'id' => 'u-2',
                'version' => '0.1.1',
                'changesUrl' => 'https://github.com/korpocms/kcms/compare/v0.1.0...v0.1.1',
                'state' => 'failed',
                'failure' => ['step' => 'migrate', 'detail' => 'migrate: No.', 'at' => '2026-12-31T11:00:00+00:00', 'retryAt' => '2026-12-31T12:00:00+00:00'],
            ],
        ];
        self::assertSame($expected, self::body($this->call('v1/packages.updates.get', token: $token)));

        self::assertNull($this->configuration->write('updates', ['mode' => 'manual']));
        $expected['mode'] = 'manual';
        unset($expected['update']['failure']['retryAt']);
        self::assertSame($expected, self::body($this->call('v1/packages.updates.get', token: $token)), 'In manual mode KCMS does not try again by itself.');
    }

    public function testTheDevelopmentReleaseHasNoUpdate(): void
    {
        $this->release = InstallationPaths::DEVELOPMENT_RELEASE;
        $this->insertUpdate('u-1', '0.1.1', 'pending', null, [], null, '2026-12-31 11:00:00');

        $updates = self::body($this->call('v1/packages.updates.get', token: $this->login()));

        self::assertSame(['development', null], [$updates['installedVersion'], $updates['update']]);
    }

    public function testACheckAnswersWithTheStateAfterIt(): void
    {
        $updates = self::body($this->call('v1/packages.updates.check', token: $this->login()));

        self::assertIsArray($updates['lastCheck']);
        self::assertTrue($updates['lastCheck']['failed'], 'The source does not answer.');
    }

    public function testACheckIsRefusedWhileOtherWorkRuns(): void
    {
        $token = $this->login();
        $this->holdSchedulerLock();

        self::assertSame(1, self::code($this->call('v1/packages.updates.check', token: $token)));
    }

    public function testInManualModeAFailedUpdateWaitsForTheNextRequest(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'manual']));
        $this->insertUpdate('u-1', '0.1.1', 'pending', null, [], null, '2026-12-31 11:00:00');
        $token = $this->login();

        self::assertSame(200, $this->call('v1/system.tick')->status);
        self::assertSame('available', $this->state($token), 'In manual mode a tick starts nothing.');

        self::assertSame(200, $this->call('v1/packages.updates.install', ['updateId' => 'u-1'], $token)->status);
        self::assertSame('failed', $this->state($token), 'The first step runs at once, and the source does not answer.');

        self::assertSame(200, $this->call('v1/packages.updates.install', ['updateId' => 'u-1'], $token)->status);
        self::assertEquals(2, $this->persistence->connection()->fetchOne('SELECT attempts FROM packages_update WHERE id = ?', ['u-1']));
    }

    public function testAnUpdateRequestedWhileOtherWorkRunsStartsWithTheNextTick(): void
    {
        $this->insertUpdate('u-1', '0.1.1', 'abandoned', 'migrate: No.', ['failedStep' => 'migrate', 'failedAt' => '2026-12-31T11:00:00+00:00'], null, '2026-12-31 11:00:00');
        $token = $this->login();
        self::assertSame(200, $this->call('v1/system.tick')->status, 'The run is due again only in a minute.');
        $this->holdSchedulerLock();

        self::assertSame(200, $this->call('v1/packages.updates.install', ['updateId' => 'u-1'], $token)->status);
        self::assertSame('waiting', $this->state($token));
        $row = $this->persistence->connection()->fetchAssociative('SELECT last_error, step_started_at FROM packages_update WHERE id = ?', ['u-1']);
        self::assertSame(['last_error' => 'migrate: No.', 'step_started_at' => null], $row);
        self::assertSame(3, self::code($this->call('v1/packages.updates.install', ['updateId' => 'u-1'], $token)), 'It is requested already.');

        $this->releaseSchedulerLock();
        self::assertSame(200, $this->call('v1/system.tick')->status);

        self::assertSame('failed', $this->state($token));
        self::assertStringStartsWith('download: ', self::text($this->persistence->connection()->fetchOne('SELECT last_error FROM packages_update WHERE id = ?', ['u-1'])));
    }

    public function testAnUpdateThatCannotBeInstalledIsRefused(): void
    {
        $token = $this->login();
        $this->insertUpdate('u-1', '0.1.1', 'superseded', null, [], null, '2026-12-31 11:00:00');
        self::assertSame(2, self::code($this->call('v1/packages.updates.install', ['updateId' => 'u-1'], $token)));

        $this->insertUpdate('u-2', '0.1.2', 'pending', null, [], null, '2026-12-31 11:00:00', '>=99');
        self::assertSame(4, self::code($this->call('v1/packages.updates.install', ['updateId' => 'u-2'], $token)));

        self::assertSame(400, $this->call('v1/packages.updates.install', [], $token)->status);
    }

    public function testAnAdministratorChoosesTheMode(): void
    {
        $token = $this->login();

        self::assertSame([], self::body($this->call('v1/packages.updates.mode.save', ['mode' => 'manual'], $token)));
        self::assertSame('manual', self::body($this->call('v1/packages.updates.get', token: $token))['mode']);

        self::assertSame(400, $this->call('v1/packages.updates.mode.save', ['mode' => 'sometimes'], $token)->status);
        self::assertSame('manual', self::body($this->call('v1/packages.updates.get', token: $token))['mode']);
    }

    public function testTheDevelopmentReleaseStoresTheModeToo(): void
    {
        $this->release = InstallationPaths::DEVELOPMENT_RELEASE;
        $token = $this->login();

        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'manual'], $token)->status);

        self::assertSame('manual', self::body($this->call('v1/packages.updates.get', token: $token))['mode']);
    }

    public function testSavingRepairsAModeThatCannotBeRead(): void
    {
        self::assertNull($this->configuration->write('updates', ['mode' => 'sometimes']));
        $token = $this->login();

        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'automatic'], $token)->status);

        self::assertSame('automatic', self::body($this->call('v1/packages.updates.get', token: $token))['mode']);
    }

    public function testAFoundUpdateWaitsInManualModeUntilTheModeIsAutomatic(): void
    {
        $token = $this->login();
        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'manual'], $token)->status);
        $this->insertUpdate('u-1', '0.1.1', 'pending', null, [], null, '2026-12-31 11:00:00');
        for ($i = 0; $i < 3; ++$i) {
            $this->persistence->connection()->executeStatement('DELETE FROM core_scheduler_job');
            self::assertSame(200, $this->call('v1/system.tick')->status);
        }
        self::assertSame('available', $this->state($token));

        // Cron ran a moment ago, so the ticks leave work that is due to it.
        $kernel = $this->kernel();
        self::assertNotNull($kernel->scheduler());
        $kernel->scheduler()->runDueWork(Trigger::Cron);
        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'automatic'], $token)->status);
        self::assertSame('available', $this->state($token), 'Saving itself installs nothing.');
        self::assertSame(200, $this->call('v1/system.tick')->status);

        self::assertSame('failed', $this->state($token), 'It started, and the source does not answer.');
        self::assertEquals(1, $this->persistence->connection()->fetchOne('SELECT attempts FROM packages_update WHERE id = ?', ['u-1']));
    }

    public function testAnUpdateThatKcmsGaveUpOnWaitsInAutomaticMode(): void
    {
        $this->insertUpdate('u-1', '0.1.1', 'abandoned', 'migrate: No.', ['failedStep' => 'migrate', 'failedAt' => '2026-12-31T11:00:00+00:00'], null, '2026-12-31 11:00:00');
        $token = $this->login();

        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'automatic'], $token)->status);
        self::assertSame(200, $this->call('v1/system.tick')->status);

        self::assertSame('abandoned', $this->persistence->connection()->fetchOne('SELECT status FROM packages_update WHERE id = ?', ['u-1']));
    }

    public function testManualModeDoesNotStopARequestedUpdate(): void
    {
        $this->insertUpdate('u-1', '0.1.1', 'requested', null, [], null, '2026-12-31 11:00:00');
        $token = $this->login();

        self::assertSame(200, $this->call('v1/packages.updates.mode.save', ['mode' => 'manual'], $token)->status);
        self::assertSame(200, $this->call('v1/system.tick')->status);

        self::assertSame('failed', $this->state($token), 'It started, and the source does not answer.');
    }

    /**
     * @param array<string, string> $body
     */
    #[DataProvider('operations')]
    public function testOnlyAdministratorsUseTheOperations(string $operation, array $body): void
    {
        self::assertSame(401, $this->call($operation, $body)->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call($operation, $body, $token)->status);
    }

    /**
     * @return iterable<string, array{string, array<string, string>}>
     */
    public static function operations(): iterable
    {
        yield 'get' => ['v1/packages.updates.get', []];

        yield 'check' => ['v1/packages.updates.check', []];

        yield 'install' => ['v1/packages.updates.install', ['updateId' => 'u-1']];

        yield 'mode.save' => ['v1/packages.updates.mode.save', ['mode' => 'manual']];
    }

    /**
     * @param array<string, string> $progress
     */
    private function insertUpdate(string $id, string $version, string $status, ?string $lastError, array $progress, ?string $retryAt, string $updatedAt, string $php = '>=8.5'): void
    {
        $this->persistence->connection()->insert('packages_update', [
            'id' => $id,
            'package_id' => 'kcms-core',
            'package_type' => 'core',
            'from_version' => '0.0.9',
            'to_version' => $version,
            'source_id' => 'source-1',
            'entry' => json_encode(['id' => 'kcms-core', 'type' => 'core', 'version' => $version, 'requires' => ['php' => $php], 'provides' => [], 'location' => 'packages/a.zip', 'size' => 1, 'sha256' => str_repeat('0', 64)], JSON_THROW_ON_ERROR),
            'status' => $status,
            'step' => 'download',
            'attempts' => null === $lastError ? 0 : 1,
            'last_error' => $lastError,
            'progress' => json_encode((object) $progress, JSON_THROW_ON_ERROR),
            'retry_at' => $retryAt,
            'created_at' => '2026-12-01 08:00:00',
            'updated_at' => $updatedAt,
        ]);
    }

    /**
     * As a run in another request does.
     */
    private function holdSchedulerLock(): void
    {
        $this->persistence->connection()->executeStatement("UPDATE core_scheduler_lock SET token = 'test', expires_at = '2099-01-01 00:00:00'");
    }

    private function releaseSchedulerLock(): void
    {
        $this->persistence->connection()->executeStatement("UPDATE core_scheduler_lock SET token = NULL, expires_at = '1970-01-01 00:00:00'");
    }

    private function state(string $token): string
    {
        $update = self::body($this->call('v1/packages.updates.get', token: $token))['update'];
        self::assertIsArray($update);

        return self::text($update['state']);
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
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, $this->release), array_filter(getenv(), is_string(...)));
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

    /**
     * The business error code of a refusal.
     */
    private static function code(Response $response): int
    {
        self::assertSame(422, $response->status, $response->body);
        $problem = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($problem);
        self::assertIsInt($problem['code']);

        return $problem['code'];
    }

    private static function text(mixed $value): string
    {
        self::assertIsString($value);

        return $value;
    }
}
