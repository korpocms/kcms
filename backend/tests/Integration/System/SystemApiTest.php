<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\System;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

/**
 * The triggers of the System feature through the kernel (ADR 033). Every
 * response is checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class SystemApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The jobs of the features and the scheduler's expiry job (ADR 033). */
    private const array JOBS = ['core.expiry', 'files.orphan-sweep', 'packages.update-check', 'packages.update-run', 'system.performance-check'];

    private TemporaryDirectory $data;

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<array<string, mixed>> */
    private array $jobStates = [];

    /** @var list<array<string, mixed>> */
    private array $performanceCheck = [];

    private int $lastSendLogId = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        $this->jobStates = $connection->fetchAllAssociative('SELECT * FROM core_scheduler_job');
        $connection->executeStatement('DELETE FROM core_scheduler_job');
        // A marker far ahead leaves the performance check nothing to
        // judge, so it touches no figures of this database (ADR 045).
        $this->performanceCheck = $connection->fetchAllAssociative('SELECT * FROM performance_check');
        $connection->executeStatement("REPLACE INTO performance_check (id, checked_until) VALUES (1, '2100-01-01 00:00:00')");
        $lastSendLogId = $connection->fetchOne('SELECT MAX(id) FROM core_mail_send_log');
        $this->lastSendLogId = is_numeric($lastSendLogId) ? (int) $lastSendLogId : 0;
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
        $connection->executeStatement('DELETE FROM core_mail_send_log WHERE id > ?', [$this->lastSendLogId]);
        $connection->executeStatement('DELETE FROM core_scheduler_job');
        foreach ($this->jobStates as $row) {
            $connection->insert('core_scheduler_job', $row);
        }
        $connection->executeStatement('DELETE FROM performance_check');
        foreach ($this->performanceCheck as $row) {
            $connection->insert('performance_check', $row);
        }
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testTheTickRunsDueWorkForAnyone(): void
    {
        $response = $this->call('v1/system.tick');

        self::assertSame(200, $response->status);
        self::assertSame('{}', $response->body);
        self::assertSame(self::JOBS, $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job ORDER BY job_id'));
        self::assertFalse($this->kernel()->scheduler()?->isDue());

        self::assertSame('{}', $this->call('v1/system.tick')->body);
    }

    public function testTheTickComesFromAnOriginOfTheInstallation(): void
    {
        self::assertSame(403, $this->call('v1/system.tick', origin: 'https://evil.example')->status);
        self::assertSame([], $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job'));
    }

    public function testRunningTheJobsNeedsThePermission(): void
    {
        self::assertSame(401, $this->call('v1/system.jobs.run')->status);

        $response = $this->call('v1/system.jobs.run', token: $this->login());

        self::assertSame(200, $response->status);
        self::assertSame(['status' => 'ran', 'jobs' => [
            ['id' => 'packages.update-check', 'outcome' => 'done'],
            ['id' => 'packages.update-run', 'outcome' => 'done'],
            ['id' => 'files.orphan-sweep', 'outcome' => 'done'],
            ['id' => 'system.performance-check', 'outcome' => 'done'],
            ['id' => 'core.expiry', 'outcome' => 'done'],
        ]], self::body($response));
        self::assertSame(['status' => 'ran', 'jobs' => []], self::body($this->call('v1/system.jobs.run', token: $this->login())));
    }

    public function testTheListedJobsRunNowInTheirOrder(): void
    {
        $token = $this->login();
        $this->call('v1/system.jobs.run', token: $token);

        $response = $this->call('v1/system.jobs.run', ['jobs' => ['packages.update-check', 'packages.update-run']], $token);

        self::assertSame(200, $response->status);
        self::assertSame(['status' => 'ran', 'jobs' => [
            ['id' => 'packages.update-check', 'outcome' => 'done'],
            ['id' => 'packages.update-run', 'outcome' => 'done'],
        ]], self::body($response));
    }

    public function testAnUnknownJobRunsNothing(): void
    {
        $response = $this->call('v1/system.jobs.run', ['jobs' => ['core.expiry', 'nobody.nothing']], $this->login());

        $problem = self::body($response);
        self::assertSame([422, 1], [$response->status, $problem['code']]);
        self::assertIsString($problem['detail']);
        self::assertStringContainsString('nobody.nothing', $problem['detail']);
        self::assertSame([], $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job'));
    }

    public function testRunningTheListedJobsNeedsThePermission(): void
    {
        $jobs = ['jobs' => ['packages.update-check']];
        self::assertSame(401, $this->call('v1/system.jobs.run', $jobs)->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/system.jobs.run', $jobs, $token)->status);
        self::assertSame([], $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job'));
    }

    public function testTheListOfJobsIsNotEmpty(): void
    {
        self::assertSame(400, $this->call('v1/system.jobs.run', ['jobs' => []], $this->login())->status);
    }

    public function testAnAdministratorReadsTheInstalledVersion(): void
    {
        $response = $this->call('v1/system.info.get', token: $this->login());

        self::assertSame(200, $response->status);
        self::assertSame(['kcms' => [
            'version' => $this->paths()->releaseId,
            'development' => $this->paths()->isDevelopmentRelease(),
        ]], self::body($response));
    }

    public function testReadingTheInformationNeedsThePermission(): void
    {
        self::assertSame(401, $this->call('v1/system.info.get')->status);

        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/system.info.get', token: $token)->status);
    }

    public function testTheProtectedOperationsAnswerWithTheirProblems(): void
    {
        $unauthorized = ['type' => 'about:blank', 'title' => 'Unauthorized', 'status' => 401, 'detail' => 'This operation needs a session.'];
        $forbidden = ['type' => 'about:blank', 'title' => 'Forbidden', 'status' => 403, 'detail' => 'You do not have the permission for this operation.'];
        $calls = [
            'v1/system.jobs.run' => [],
            'v1/system.jobs.run with jobs' => ['jobs' => ['packages.update-check']],
            'v1/system.info.get' => [],
            'v1/system.mail.get' => [],
            'v1/system.mail.save' => self::mailSettings(),
            'v1/system.mail.test' => [],
        ];
        foreach ($calls as $name => $body) {
            self::assertSame($unauthorized, self::body($this->call(explode(' ', $name)[0], $body)), $name);
        }

        $token = $this->login();
        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'Unknown jobs: a.unknown, b.unknown.', 'code' => 1], self::body($this->call('v1/system.jobs.run', ['jobs' => ['a.unknown', 'core.expiry', 'b.unknown']], $token)));

        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');
        foreach ($calls as $name => $body) {
            self::assertSame($forbidden, self::body($this->call(explode(' ', $name)[0], $body, $token)), $name);
        }
    }

    public function testTheMailSettingsNeedThePermission(): void
    {
        $token = $this->login();
        $this->persistence->connection()->executeStatement('UPDATE access_user SET admin_at = NULL');

        self::assertSame(403, $this->call('v1/system.mail.save', self::mailSettings(), $token)->status);
        self::assertEquals(new ConfigurationLookup(null), new ConfigurationStore($this->data->path.'/config')->read('mail'));
    }

    public function testWithoutAMailServerTheDefaultsAreShown(): void
    {
        $response = $this->call('v1/system.mail.get', token: $this->login());

        self::assertSame(200, $response->status);
        self::assertSame([
            'configured' => false,
            'host' => '',
            'port' => 587,
            'encryption' => 'starttls',
            'username' => '',
            'passwordSet' => false,
            'senderAddress' => '',
            'headers' => [],
            'batchSize' => 50,
        ], self::body($response));
    }

    public function testThePasswordIsWriteOnly(): void
    {
        $token = $this->login();

        $saved = $this->call('v1/system.mail.save', self::mailSettings(['password' => 's3cret']), $token);
        $kept = $this->call('v1/system.mail.save', self::mailSettings(), $token);

        self::assertSame(200, $saved->status);
        self::assertStringNotContainsString('s3cret', $saved->body.$kept->body);
        self::assertSame([true, true], [self::body($saved)['passwordSet'], self::body($kept)['passwordSet']]);
        $stored = new ConfigurationStore($this->data->path.'/config')->read('mail');
        self::assertInstanceOf(ConfigurationLookup::class, $stored);
        self::assertSame('s3cret', $stored->values['password'] ?? null);
        self::assertSame(['configured' => true, 'host' => 'smtp.verein.example', 'port' => 587, 'encryption' => 'starttls', 'username' => 'kcms@verein.example', 'passwordSet' => true, 'senderAddress' => 'kcms@verein.example', 'headers' => [
            ['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms'],
        ], 'batchSize' => 50], self::body($this->call('v1/system.mail.get', token: $token)));

        $cleared = $this->call('v1/system.mail.save', self::mailSettings(['password' => '']), $token);

        self::assertFalse(self::body($cleared)['passwordSet']);
    }

    public function testARefusedValueIsReportedAtItsField(): void
    {
        $token = $this->login();

        $header = $this->call('v1/system.mail.save', self::mailSettings(['headers' => [
            ['name' => 'X-Kcms', 'value' => '1'],
            ['name' => 'Reply-To', 'value' => 'evil@example.org'],
        ]]), $token);
        $username = $this->call('v1/system.mail.save', self::mailSettings(['username' => "kcms\nBcc: x"]), $token);

        self::assertSame(400, $header->status);
        self::assertSame([['pointer' => '/headers/1/name', 'detail' => 'The mail module sets this header itself.']], self::body($header)['errors']);
        self::assertSame([['pointer' => '/username', 'detail' => 'The user name must not contain control characters.']], self::body($username)['errors']);
        self::assertEquals(new ConfigurationLookup(null), new ConfigurationStore($this->data->path.'/config')->read('mail'));
    }

    public function testWithoutAMailServerTheTestMailIsUnavailable(): void
    {
        $response = $this->call('v1/system.mail.test', token: $this->login());

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'No mail server is configured.', 'code' => 2], self::body($response));
    }

    public function testAFailedTestMailNamesTheStepAndIsRecorded(): void
    {
        $token = $this->login();
        // Nothing listens on the discard port of the container itself.
        self::assertSame(200, $this->call('v1/system.mail.save', self::mailSettings(['host' => '127.0.0.1', 'port' => 9, 'encryption' => 'none', 'username' => '']), $token)->status);

        $response = $this->call('v1/system.mail.test', token: $token);

        self::assertSame(['type' => 'about:blank', 'title' => 'Unprocessable Content', 'status' => 422, 'detail' => 'The mail server could not be reached, or the encrypted connection failed.', 'code' => 3], self::body($response));
        self::assertSame(
            [['feature' => 'mail', 'recipients' => '["'.self::EMAIL.'"]', 'outcome' => 'failed', 'error' => 'Connect']],
            $this->persistence->connection()->fetchAllAssociative('SELECT feature, recipients, outcome, error FROM core_mail_send_log WHERE id > ?', [$this->lastSendLogId]),
        );
    }

    public function testDuringTheUpdatePauseOnlyTheTickIsAnswered(): void
    {
        $token = $this->login();
        self::assertNull(new ConfigurationStore($this->data->path.'/tmp')->write('update-pause', ['retryAfter' => 5]));

        self::assertSame(200, $this->call('v1/system.tick')->status);
        self::assertSame(self::JOBS, $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job ORDER BY job_id'));
        self::assertSame(503, $this->call('v1/system.jobs.run', token: $token)->status);
        self::assertSame(503, $this->call('v1/system.info.get', token: $token)->status);
        self::assertSame(503, $this->call('v1/access.session.get', token: $token)->status);
    }

    public function testBeforeTheSetupIsFinishedThereIsNoTick(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'migrated']));

        self::assertSame(404, $this->call('v1/system.tick')->status);
        self::assertSame([], $this->persistence->connection()->fetchFirstColumn('SELECT job_id FROM core_scheduler_job'));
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
    private function call(string $operation, array $body = [], ?string $token = null, string $origin = 'https://kcms.test'): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        if (!in_array($response->status, [404, 503], true)) {
            ApiSpecification::bundled()->assertResponseMatches($operation, $response);
        }

        return $response;
    }

    /**
     * @param array<string, mixed> $changes
     *
     * @return array<string, mixed>
     */
    private static function mailSettings(array $changes = []): array
    {
        return [
            'host' => 'smtp.verein.example',
            'port' => 587,
            'encryption' => 'starttls',
            'username' => 'kcms@verein.example',
            'senderAddress' => 'kcms@verein.example',
            'headers' => [['name' => 'BIMI-Selector', 'value' => 'v=BIMI1; s=kcms']],
            'batchSize' => 50,
            ...$changes,
        ];
    }

    private function kernel(): Kernel
    {
        // Without MAIL_HOST, so the development fallback to Mailpit does
        // not configure mail behind the tests' back.
        $environment = array_filter(getenv(), is_string(...));
        unset($environment['MAIL_HOST'], $environment['MAIL_PORT']);
        $kernel = Kernel::open($this->paths(), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
    }

    private function paths(): InstallationPaths
    {
        return ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE);
    }

    /**
     * @return array<mixed>
     */
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }
}
