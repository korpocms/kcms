<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Packages;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Psr\Log\NullLogger;

/**
 * The plugin lifecycle and plugin operations through the kernel
 * (ADR 011, ADR 013), with the example plugin and a broken fixture plugin
 * linked as in the development environment. Feature responses are checked
 * against the bundled spec; plugin operations have their own.
 *
 * The test shares the database of the development environment, so it
 * sets the registry and the example plugin's notes aside and restores
 * them.
 *
 * @internal
 *
 * @coversNothing
 */
final class PluginsApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string LINKED = 'plugins/example,backend/tests/Integration/Packages/Fixtures/broken';

    private const string NOTES = 'plugin_example_note';

    private const string HISTORY = 'plugin_example_migrations';

    private TemporaryDirectory $data;

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<array<string, mixed>> */
    private array $registry = [];

    /** @var null|list<array<string, mixed>> null if the notes table did not exist */
    private ?array $notes = null;

    protected function setUp(): void
    {
        parent::setUp();
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        $this->registry = $connection->fetchAllAssociative('SELECT * FROM packages_installed');
        $connection->executeStatement('DELETE FROM packages_installed');
        if ($this->tableExists(self::NOTES)) {
            $this->notes = $connection->fetchAllAssociative('SELECT * FROM '.self::NOTES);
            $connection->executeStatement('DROP TABLE '.self::NOTES);
        }
        $connection->executeStatement('DROP TABLE IF EXISTS '.self::HISTORY);

        $this->data = new TemporaryDirectory();
        new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']);
        $this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD);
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
        $connection->executeStatement('DELETE FROM packages_installed');
        foreach ($this->registry as $row) {
            $connection->insert('packages_installed', $row);
        }
        if (null !== $this->notes) {
            // The notes table existed before; a test that never enabled
            // the plugin leaves it dropped, so its migration recreates it.
            if (!$this->tableExists(self::NOTES)) {
                $connection->executeStatement('DROP TABLE IF EXISTS '.self::HISTORY);
                new MigrationRunner($this->persistence, new NullLogger())->migrate(new MigrationSet(self::HISTORY, 'KcmsPlugin\Example\Migrations', dirname(__DIR__, 4).'/plugins/example/backend/migrations'));
            }
            $connection->executeStatement('DELETE FROM '.self::NOTES);
            foreach ($this->notes as $row) {
                $connection->insert(self::NOTES, $row);
            }
        }
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testAnAdministratorEnablesTheLinkedExamplePlugin(): void
    {
        $token = $this->login();

        self::assertSame(['plugins' => [
            ['id' => 'broken-fixture', 'version' => '1.0.0', 'state' => 'disabled', 'linked' => true, 'problem' => null],
            ['id' => 'example', 'version' => '0.1.0', 'state' => 'disabled', 'linked' => true, 'problem' => null],
        ]], self::body($this->call('v1/packages.plugins.list', token: $token)));
        self::assertSame(404, $this->call('plugins/example/v1/notes.list', token: $token)->status);

        $enabled = $this->call('v1/packages.plugins.enable', ['id' => 'example'], $token);

        self::assertSame(['id' => 'example', 'version' => '0.1.0', 'state' => 'enabled', 'linked' => true, 'problem' => null], self::body($enabled));
        self::assertTrue($this->tableExists(self::NOTES));
        self::assertSame(['KcmsPlugin\Example\Migrations\Version20261221000000'], $this->persistence->connection()->fetchFirstColumn('SELECT version FROM '.self::HISTORY));

        $added = self::body($this->call('plugins/example/v1/notes.add', ['text' => 'Stammtisch on Friday'], $token));
        $listed = self::body($this->call('plugins/example/v1/notes.list', token: $token));

        self::assertIsArray($added['note']);
        self::assertSame('Stammtisch on Friday', $added['note']['text']);
        self::assertIsString($added['note']['author']);
        self::assertSame(['notes' => [$added['note']]], $listed);
        self::assertSame(400, $this->call('plugins/example/v1/notes.add', ['text' => ''], $token)->status);
    }

    public function testAdministratorsHoldThePluginPermissions(): void
    {
        $token = $this->login();
        $this->call('v1/packages.plugins.enable', ['id' => 'example'], $token);

        $permissions = self::body($this->call('v1/access.session.get', token: $token))['permissions'];

        self::assertIsArray($permissions);
        self::assertContains('example.notes.read', $permissions);
        self::assertContains('example.notes.write', $permissions);
        self::assertContains('packages.manage', $permissions);
    }

    public function testPluginOperationsAndTheLifecycleNeedPermissions(): void
    {
        $this->call('v1/packages.plugins.enable', ['id' => 'example'], $this->login());

        self::assertSame(401, $this->call('plugins/example/v1/notes.list')->status);
        self::assertSame(401, $this->call('plugins/example/v1/notes.add', ['text' => 'Hi'])->status);
        self::assertSame(401, $this->call('v1/packages.plugins.list')->status);
        self::assertSame(401, $this->call('v1/packages.plugins.disable', ['id' => 'example'])->status);
        self::assertSame(403, $this->call('plugins/example/v1/notes.list', origin: 'https://evil.example')->status);
    }

    public function testADisabledPluginHasNoOperations(): void
    {
        $token = $this->login();
        $this->call('v1/packages.plugins.enable', ['id' => 'example'], $token);
        self::assertSame(200, $this->call('plugins/example/v1/notes.list', token: $token)->status);

        $disabled = $this->call('v1/packages.plugins.disable', ['id' => 'example'], $token);

        self::assertSame('disabled', self::body($disabled)['state']);
        self::assertSame(404, $this->call('plugins/example/v1/notes.list', token: $token)->status);
        self::assertTrue($this->tableExists(self::NOTES));
    }

    public function testABrokenPluginIsMarkedFailedWhileTheRestWorks(): void
    {
        $token = $this->login();
        $this->call('v1/packages.plugins.enable', ['id' => 'example'], $token);
        self::assertSame('enabled', self::body($this->call('v1/packages.plugins.enable', ['id' => 'broken-fixture'], $token))['state']);

        self::assertSame(200, $this->call('plugins/example/v1/notes.add', ['text' => 'Still working'], $token)->status);

        $plugins = self::body($this->call('v1/packages.plugins.list', token: $token))['plugins'];
        self::assertIsArray($plugins);
        self::assertSame(
            ['id' => 'broken-fixture', 'version' => '1.0.0', 'state' => 'failed', 'linked' => true, 'problem' => 'Registering the plugin failed with RuntimeException; the log has the details.'],
            $plugins[0],
        );
        self::assertSame(['plugins' => [[
            'id' => 'example',
            'version' => '0.1.0',
            'contract' => '^0.1',
            'entry' => '/app/plugins/example/0.1.0/entry.js',
            'navigation' => [['label' => 'Notes', 'path' => '/plugins/example']],
        ]]], self::body($this->call('v1/packages.plugins.frontend', token: $token)));
        self::assertSame(['plugins' => [['id' => 'example', 'version' => '0.1.0', 'contract' => '^0.1', 'entry' => '/app/plugins/example/0.1.0/entry.js', 'navigation' => []]]], self::body($this->call('v1/packages.plugins.frontend')));
        $permissions = self::body($this->call('v1/access.session.get', token: $token))['permissions'];
        self::assertIsArray($permissions);
        self::assertNotContains('broken-fixture.use', $permissions);
    }

    public function testUnknownPluginsAreBusinessErrors(): void
    {
        $response = $this->call('v1/packages.plugins.enable', ['id' => 'gallery'], $this->login());

        self::assertSame(422, $response->status);
        self::assertSame(1, self::body($response)['code']);
    }

    private function login(): string
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $response->header('Set-Cookie') ?? '', $match));

        return $match[1];
    }

    /**
     * @param array<string, string> $body
     */
    private function call(string $operation, array $body = [], ?string $token = null, string $origin = 'https://kcms.test'): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));
        if (!str_starts_with($operation, 'plugins/') && 404 !== $response->status) {
            ApiSpecification::bundled()->assertResponseMatches($operation, $response);
        }

        return $response;
    }

    private function kernel(): Kernel
    {
        $kernel = new Kernel(
            new InstallationPaths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE),
            ['KCMS_LINKED_PLUGINS' => self::LINKED] + array_filter(getenv(), is_string(...)),
        );
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;

        return $kernel;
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
