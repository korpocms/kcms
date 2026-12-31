<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Packages;

use Kcms\Core\Configuration\PublicApi\ConfigurationLookup;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

/**
 * Updates end to end (ADR 016, ADR 017, ADR 018): a signed test repository
 * served by `php -S` on a private address the configuration allows, an
 * installation with the ADR 025 layout in a temporary directory, and the
 * cron script or the requests of an administrator as the triggers. Each cron run is a fresh PHP process,
 * so the first run after the switch runs on the new release, as a request
 * would.
 *
 * The releases contain the backend sources and migrations of this
 * checkout; their vendor/autoload.php loads the checkout's autoloader, so
 * no release needs its own Composer packages. A broken release replaces
 * that file with one that fails to load a class the smoke test needs.
 *
 * The test shares the development database. A core update takes a
 * snapshot of all its tables and restores it on rollback, which this test
 * checks with the rows of the development installation in place; the
 * test removes its sources, updates, test tables, and migration versions.
 *
 * @internal
 *
 * @coversNothing
 */
final class UpdateTest extends DatabaseTestCase
{
    private const string REPOSITORY = 'kcms-update-test';

    private const string ADDED_TABLE = 'update_test_added';

    private const string BROKEN_TABLE = 'update_test_broken';

    private const array TEST_MIGRATIONS = ['Version20991230000000', 'Version20991231000000'];

    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private TemporaryDirectory $directory;

    private string $root;

    private int $port;

    /** @var null|resource */
    private $server;

    /** @var non-empty-string */
    private string $rootKeys;

    /** @var non-empty-string */
    private string $signingKeys;

    /** The sequence of the last test index, starting at a real one: the official repository counts in milliseconds. */
    private int $sequence = 1_797_862_017_554;

    /** @var array<string, array<string, mixed>> the entries of the published index by key */
    private array $entries = [];

    /** @var array<string, list<array<string, mixed>>> */
    private array $setAside = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        foreach (['packages_source', 'packages_update', 'packages_installed', 'core_scheduler_job'] as $table) {
            $this->setAside[$table] = $connection->fetchAllAssociative('SELECT * FROM '.$table);
            $connection->executeStatement('DELETE FROM '.$table);
        }
        $connection->executeStatement("UPDATE core_scheduler_lock SET token = NULL, expires_at = '1970-01-01 00:00:00'");

        $this->directory = new TemporaryDirectory();
        $this->root = $this->directory->path.'/www';
        $this->rootKeys = sodium_crypto_sign_keypair();
        $this->signingKeys = sodium_crypto_sign_keypair();
        $this->port = random_int(20000, 29999);
        mkdir($this->directory->path.'/repository/packages', 0o777, true);
        $this->startRepository();
        $this->install();
        $this->createAdministrator();
    }

    protected function tearDown(): void
    {
        if (is_resource($this->server)) {
            proc_terminate($this->server);
            proc_close($this->server);
        }
        $connection = $this->persistence->connection();
        $connection->executeStatement('DROP TABLE IF EXISTS '.self::ADDED_TABLE);
        $connection->executeStatement('DROP TABLE IF EXISTS '.self::BROKEN_TABLE);
        foreach (self::TEST_MIGRATIONS as $version) {
            $connection->executeStatement('DELETE FROM core_migrations WHERE version = ?', ['Kcms\Migrations\Core\\'.$version]);
        }
        foreach ($this->setAside as $table => $rows) {
            $connection->executeStatement('DELETE FROM '.$table);
            foreach ($rows as $row) {
                $connection->insert($table, $row);
            }
        }
        $this->restoreAccessRows();
        $this->directory->remove();
        parent::tearDown();
    }

    public function testACoreUpdateIsInstalledAndABrokenOneRolledBack(): void
    {
        $users = $this->persistence->connection()->fetchAllAssociative('SELECT * FROM access_user ORDER BY id');
        $this->publish(['0.1.1' => $this->coreRelease('0.1.1', addedMigration: true)]);

        $this->cron();
        self::assertSame(['verifying', 'verify'], $this->updateState('0.1.1'));
        self::assertSame('0.1.1', $this->pathsFile()['release']);
        self::assertFileExists($this->root.'/kcms/data/tmp/update-pause.php');

        // The notice page's tick settles the update and is then answered by the new code.
        self::assertSame(200, $this->tick());
        self::assertSame(['completed', 'done'], $this->updateState('0.1.1'));
        self::assertFileDoesNotExist($this->root.'/kcms/data/tmp/update-pause.php');
        self::assertDirectoryDoesNotExist($this->root.'/kcms/releases/0.1.0', 'The previous release is deleted after the health check.');
        self::assertTrue($this->tableExists(self::ADDED_TABLE));

        // 0.1.2 migrates, switches, and then fails the smoke test.
        $this->publish(['0.1.1' => null, '0.1.2' => $this->coreRelease('0.1.2', brokenAutoload: true, brokenMigration: false)]);
        $this->cron();
        self::assertSame(['verifying', 'verify'], $this->updateState('0.1.2'));
        $this->cron();

        $failed = $this->update('0.1.2');
        self::assertSame(['pending', 'download'], [$failed['status'], $failed['step']]);
        self::assertEquals(1, $failed['attempts']);
        self::assertIsString($failed['last_error']);
        self::assertSame('verify: The health check failed with an unexpected error; see the log.', $failed['last_error']);
        $crashes = $this->persistence->connection()->fetchFirstColumn('SELECT context FROM core_log WHERE message = ?', ['Update smoke test crashed']);
        $this->persistence->connection()->executeStatement('DELETE FROM core_log WHERE message = ?', ['Update smoke test crashed']);
        self::assertCount(1, $crashes);
        self::assertIsString($crashes[0]);
        self::assertStringContainsString('Broken release', $crashes[0]);
        self::assertSame('0.1.1', $this->pathsFile()['release']);
        self::assertSame($this->root.'/kcms/releases/0.1.1', $this->pathsFile()['code'] ?? null);
        self::assertFileDoesNotExist($this->root.'/kcms/data/tmp/update-pause.php');
        self::assertSame($users, $this->persistence->connection()->fetchAllAssociative('SELECT * FROM access_user ORDER BY id'));
    }

    public function testAMigrationThatFailsHalfwayIsUndoneByTheSnapshot(): void
    {
        $this->publish(['0.1.1' => $this->coreRelease('0.1.1', brokenMigration: true)]);

        $this->cron();

        $failed = $this->update('0.1.1');
        self::assertSame('pending', $failed['status']);
        self::assertIsString($failed['last_error']);
        self::assertStringStartsWith('migrate: ', $failed['last_error']);
        self::assertFalse($this->tableExists(self::BROKEN_TABLE), 'The snapshot restore drops the table the migration created.');
        self::assertSame([], $this->persistence->connection()->fetchFirstColumn('SELECT version FROM core_migrations WHERE version LIKE ?', ['%Version2099%']));
        self::assertSame('0.1.0', $this->pathsFile()['release']);
        self::assertFileDoesNotExist($this->root.'/kcms/data/tmp/update-pause.php');
    }

    public function testAnAdministratorRetriesAFailedUpdateUntilTheNewVersionAnswers(): void
    {
        self::assertNull(new ConfigurationStore($this->root.'/kcms/data/config')->write('updates', ['mode' => 'manual']));
        $location = $this->coreRelease('0.1.1', addedMigration: true);
        $this->publish(['0.1.1' => $location]);
        $archive = $this->directory->path.'/repository/'.$location;
        rename($archive, $archive.'.away');
        $token = $this->login();

        $found = self::shownUpdate($this->request('v1/packages.updates.check', '{}', $token));
        self::assertSame(['0.1.1', 'available'], [$found['version'], $found['state']]);
        self::assertIsString($found['id']);
        $install = json_encode(['updateId' => $found['id']], JSON_THROW_ON_ERROR);
        self::assertSame(200, $this->tick());
        self::assertSame('available', self::shownUpdate($this->request('v1/packages.updates.get', '{}', $token))['state'], 'In manual mode it waits.');

        self::assertSame(200, $this->request('v1/packages.updates.install', $install, $token)[0]);
        $failed = self::shownUpdate($this->request('v1/packages.updates.get', '{}', $token));
        self::assertSame('failed', $failed['state']);
        self::assertIsArray($failed['failure']);
        self::assertSame('download', $failed['failure']['step']);
        self::assertArrayNotHasKey('retryAt', $failed['failure']);

        // The archive is back, and the administrator tries again.
        rename($archive.'.away', $archive);
        self::assertSame(200, $this->request('v1/packages.updates.install', $install, $token)[0]);
        $installed = null;
        for ($tick = 0; $tick < 20 && '0.1.1' !== $installed; ++$tick) {
            self::assertSame(200, $this->tick());
            [$status, $overview] = $this->request('v1/packages.updates.get', '{}', $token);
            self::assertContains($status, [200, 503], 'The page sees the progress or the pause.');
            $installed = $overview['installedVersion'] ?? null;
        }

        self::assertSame('0.1.1', $installed, 'The ticks lead the update to its end.');
        self::assertSame(['completed', 'done'], $this->updateState('0.1.1'));
        self::assertTrue($this->tableExists(self::ADDED_TABLE));
        self::assertFileDoesNotExist($this->root.'/kcms/data/tmp/update-pause.php');
    }

    /**
     * Writes the installation of release 0.1.0: the ADR 025 layout, the
     * configuration, and the paths file.
     */
    private function install(): void
    {
        self::copyRelease($this->root.'/kcms/releases/0.1.0', '0.1.0');
        foreach (glob(self::checkout().'/public/{,*/}*.php', GLOB_BRACE) ?: [] as $file) {
            $relative = substr($file, strlen(self::checkout().'/public/'));
            if ('kcms-paths.php' !== $relative) {
                @mkdir(dirname($this->root.'/'.$relative), 0o777, true);
                copy($file, $this->root.'/'.$relative);
            }
        }
        $config = new ConfigurationStore($this->root.'/kcms/data/config');
        self::assertNull($config->write('database', [
            'host' => (string) getenv('DB_HOST'),
            'port' => (int) (getenv('DB_PORT') ?: '3306'),
            'name' => (string) getenv('DB_NAME'),
            'user' => (string) getenv('DB_USER'),
            'password' => (string) getenv('DB_PASSWORD'),
        ]));
        self::assertNull($config->write('installation', ['progress' => 'installed']));
        self::assertNull($config->write('network', ['allowedPrivateHosts' => ['127.0.0.1:'.$this->port]]));
        self::assertNull($config->write('repositories', ['sources' => [[
            'url' => 'http://127.0.0.1:'.$this->port.'/',
            'repository' => self::REPOSITORY,
            'rootPublicKey' => base64_encode(sodium_crypto_sign_publickey($this->rootKeys)),
            'official' => true,
        ]]]));
        self::assertNull(new ConfigurationStore($this->root)->write('kcms-paths', ['code' => $this->root.'/kcms/releases/0.1.0', 'data' => $this->root.'/kcms/data', 'release' => '0.1.0']));
    }

    /**
     * A core release archive: the checkout's backend sources and
     * migrations, a shim autoloader, and its manifest.
     */
    private function coreRelease(string $version, bool $addedMigration = false, bool $brokenMigration = false, bool $brokenAutoload = false): string
    {
        $tree = $this->directory->path.'/build/'.$version;
        self::copyRelease($tree, $version);
        if ($addedMigration) {
            file_put_contents($tree.'/backend/migrations/Core/Version20991230000000.php', self::migration('Version20991230000000', 'CREATE TABLE '.self::ADDED_TABLE.' (id INT NOT NULL PRIMARY KEY)'));
        }
        if ($brokenMigration) {
            file_put_contents($tree.'/backend/migrations/Core/Version20991231000000.php', self::migration('Version20991231000000', 'CREATE TABLE '.self::BROKEN_TABLE.' (id INT NOT NULL PRIMARY KEY)', 'INSERT INTO no_such_table VALUES (1)'));
        }
        if ($brokenAutoload) {
            file_put_contents($tree.'/backend/vendor/autoload.php', sprintf(<<<'PHP'
                <?php

                $loader = require %s;
                spl_autoload_register(static function (string $class): void {
                    if ('Kcms\Features\Installation\Presentation\Api\InstallationApiEntry' === $class) {
                        throw new \Error('Broken release: '.$class);
                    }
                }, true, true);

                return $loader;

                PHP, var_export(self::checkout().'/backend/vendor/autoload.php', true)));
        }
        file_put_contents($tree.'/kcms-package.json', json_encode(['format' => 1, 'id' => 'kcms-core', 'type' => 'core', 'version' => $version, 'requires' => ['php' => '>=8.5']], JSON_THROW_ON_ERROR));

        return $this->zip($tree, 'kcms-core/kcms-core-'.$version.'.zip');
    }

    /**
     * Signs and serves an index with the given archives; null leaves an
     * earlier entry out.
     *
     * @param array<string, ?string> $archives
     */
    private function publish(array $archives): void
    {
        $entries = &$this->entries;
        foreach ($archives as $key => $location) {
            if (null === $location) {
                unset($entries[$key]);

                continue;
            }
            $zip = new \ZipArchive();
            $zip->open($this->directory->path.'/repository/'.$location);
            $manifest = json_decode((string) $zip->getFromName('kcms-package.json'), true, 16, JSON_THROW_ON_ERROR);
            $zip->close();
            self::assertIsArray($manifest);
            $bytes = (string) file_get_contents($this->directory->path.'/repository/'.$location);
            $entries[$key] = [
                'id' => $manifest['id'],
                'type' => $manifest['type'],
                'version' => $manifest['version'],
                'requires' => $manifest['requires'],
                'location' => $location,
                'size' => strlen($bytes),
                'sha256' => hash('sha256', $bytes),
            ];
        }
        $index = json_encode(['format' => 1, 'repository' => self::REPOSITORY, 'sequence' => ++$this->sequence, 'packages' => array_values($entries)], JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        $publicKey = base64_encode(sodium_crypto_sign_publickey($this->signingKeys));
        file_put_contents($this->directory->path.'/repository/index.json', $index);
        file_put_contents($this->directory->path.'/repository/index.json.sig', json_encode([
            'format' => 1,
            'certificate' => [
                'keyVersion' => 1,
                'publicKey' => $publicKey,
                'signature' => base64_encode(sodium_crypto_sign_detached("kcms-signing-key\n1\n{$publicKey}", sodium_crypto_sign_secretkey($this->rootKeys))),
            ],
            'signature' => base64_encode(sodium_crypto_sign_detached($index, sodium_crypto_sign_secretkey($this->signingKeys))),
        ], JSON_THROW_ON_ERROR));
        // The check runs every six hours and the run every minute; the test makes them due again.
        $this->persistence->connection()->executeStatement('DELETE FROM core_scheduler_job');
        @unlink($this->root.'/kcms/data/tmp/scheduler.php');
    }

    private function zip(string $tree, string $location): string
    {
        $path = $this->directory->path.'/repository/packages/'.$location;
        @mkdir(dirname($path), 0o777, true);
        $zip = new \ZipArchive();
        $zip->open($path, \ZipArchive::CREATE);
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($tree, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file instanceof \SplFileInfo && $file->isFile()) {
                $zip->addFile($file->getPathname(), substr($file->getPathname(), strlen($tree) + 1));
            }
        }
        $zip->close();

        return 'packages/'.$location;
    }

    /**
     * Runs the cron script on the installation's paths file in a new PHP
     * process, as the cron trigger of ADR 033 does.
     */
    private function cron(): void
    {
        $process = proc_open(
            [PHP_BINARY, self::checkout().'/backend/bin/kcms-cron.php', $this->root.'/kcms-paths.php'],
            [1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
            $pipes,
        );
        self::assertIsResource($process);
        $output = stream_get_contents($pipes[1]).stream_get_contents($pipes[2]);
        $status = proc_close($process);
        self::assertSame(0, $status, 'The cron script failed: '.$output);
    }

    private function createAdministrator(): void
    {
        $this->inNewProcess(sprintf(
            'exit(null === $kernel->access()?->createFirstAdministrator(%s, "Anna", %s) ? 0 : 1);',
            var_export(self::EMAIL, true),
            var_export(self::PASSWORD, true),
        ));
    }

    private function login(): string
    {
        [$status, , $cookie] = $this->request('v1/access.login', json_encode(['email' => self::EMAIL, 'password' => self::PASSWORD], JSON_THROW_ON_ERROR));
        self::assertSame(200, $status);
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $cookie, $match));

        return $match[1];
    }

    /**
     * Sends the tick of the update notice page (ADR 018) and returns the
     * status.
     */
    private function tick(): int
    {
        return $this->request('v1/system.tick', '{}')[0];
    }

    /**
     * Sends a request to the API in a new PHP process, as a browser would.
     *
     * @return array{int, array<mixed>, string} the status, the body, and the cookie it sets
     */
    private function request(string $operation, string $body, ?string $token = null): array
    {
        $headers = ['host' => 'kcms.invalid', 'origin' => 'https://kcms.invalid', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $output = $this->inNewProcess(sprintf(
            '$response = $kernel->respondToApi(new Kcms\Core\Http\PublicApi\Request("POST", %s, %s, %s, remoteAddress: "192.0.2.10"));'
            .' echo json_encode([$response->status, $response->body, $response->header("Set-Cookie") ?? ""], JSON_THROW_ON_ERROR);',
            var_export('/api/'.$operation, true),
            var_export($headers, true),
            var_export($body, true),
        ));
        $response = json_decode($output, true, 16, JSON_THROW_ON_ERROR);
        self::assertIsArray($response);
        [$status, $json, $cookie] = $response;
        self::assertIsInt($status);
        self::assertIsString($json);
        self::assertIsString($cookie);
        $decoded = json_decode($json, true, 64, JSON_THROW_ON_ERROR);
        self::assertIsArray($decoded);

        return [$status, $decoded, $cookie];
    }

    /**
     * Runs the code with the $kernel of the active release and returns its
     * output.
     */
    private function inNewProcess(string $code): string
    {
        $script = <<<'PHP'
            $paths = require $argv[1];
            require $paths['code'].'/backend/bootstrap.php';
            require $paths['code'].'/backend/vendor/autoload.php';
            $kernel = Kcms\App\Composition\Kernel::fromPathsFile($paths, dirname($argv[1]));

            PHP;
        $process = proc_open([PHP_BINARY, '-r', $script.$code, '--', $this->root.'/kcms-paths.php'], [1 => ['pipe', 'w'], 2 => ['pipe', 'w']], $pipes);
        self::assertIsResource($process);
        $output = (string) stream_get_contents($pipes[1]);
        $errors = (string) stream_get_contents($pipes[2]);
        self::assertSame(0, proc_close($process), 'The request failed: '.$output.$errors);

        return $output;
    }

    /**
     * The update of an overview.
     *
     * @param array{int, array<mixed>, string} $response
     *
     * @return array<mixed>
     */
    private static function shownUpdate(array $response): array
    {
        self::assertSame(200, $response[0]);
        self::assertIsArray($response[1]['update']);

        return $response[1]['update'];
    }

    private function startRepository(): void
    {
        $server = proc_open(
            [PHP_BINARY, '-S', '127.0.0.1:'.$this->port, '-t', $this->directory->path.'/repository'],
            [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']],
            $pipes,
        );
        self::assertIsResource($server);
        $this->server = $server;
        for ($attempt = 0; $attempt < 50; ++$attempt) {
            $socket = @stream_socket_client('tcp://127.0.0.1:'.$this->port, $errorCode, $errorMessage, 0.1);
            if (false !== $socket) {
                fclose($socket);

                return;
            }
            usleep(100_000);
        }
        self::fail('The repository server did not start.');
    }

    /**
     * @return array{string, string} status and step
     */
    private function updateState(string $version): array
    {
        $update = $this->update($version);

        self::assertIsString($update['status']);
        self::assertIsString($update['step']);

        return [$update['status'], $update['step']];
    }

    /**
     * @return array<string, mixed>
     */
    private function update(string $version): array
    {
        $row = $this->persistence->connection()->fetchAssociative('SELECT * FROM packages_update WHERE to_version = ?', [$version]);
        self::assertIsArray($row, 'No update to '.$version.' was recorded.');

        return $row;
    }

    /**
     * @return array<mixed>
     */
    private function pathsFile(): array
    {
        $read = new ConfigurationStore($this->root)->read('kcms-paths');
        self::assertInstanceOf(ConfigurationLookup::class, $read);

        return $read->values ?? [];
    }

    private static function copyRelease(string $target, string $version): void
    {
        foreach (['backend/src', 'backend/migrations'] as $directory) {
            self::copyDirectory(self::checkout().'/'.$directory, $target.'/'.$directory);
        }
        copy(self::checkout().'/backend/bootstrap.php', $target.'/backend/bootstrap.php');
        mkdir($target.'/backend/vendor', 0o777, true);
        file_put_contents($target.'/backend/vendor/autoload.php', '<?php return require '.var_export(self::checkout().'/backend/vendor/autoload.php', true).";\n");
        mkdir($target.'/public/api', 0o777, true);
        copy(self::checkout().'/public/index.php', $target.'/public/index.php');
        copy(self::checkout().'/public/api/index.php', $target.'/public/api/index.php');
        file_put_contents($target.'/public/release.txt', $version);
    }

    private static function copyDirectory(string $source, string $target): void
    {
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($source, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file instanceof \SplFileInfo && $file->isFile()) {
                $destination = $target.'/'.substr($file->getPathname(), strlen($source) + 1);
                @mkdir(dirname($destination), 0o777, true);
                copy($file->getPathname(), $destination);
            }
        }
    }

    private static function migration(string $class, string ...$statements): string
    {
        $sql = implode("\n", array_map(static fn (string $statement): string => '        $this->addSql('.var_export($statement, true).');', $statements));

        return <<<PHP
            <?php

            declare(strict_types=1);

            namespace Kcms\\Migrations\\Core;

            use Doctrine\\DBAL\\Schema\\Schema;
            use Doctrine\\Migrations\\AbstractMigration;

            final class {$class} extends AbstractMigration
            {
                public function up(Schema \$schema): void
                {
            {$sql}
                }

                public function isTransactional(): bool
                {
                    return false;
                }
            }

            PHP;
    }

    private static function checkout(): string
    {
        return dirname(__DIR__, 4);
    }
}
