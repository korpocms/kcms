<?php

declare(strict_types=1);

namespace Kcms\Tests\Benchmark;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Http\PublicApi\OperationRegistry;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Performance\PublicApi\RequestStart;
use Kcms\Features\Access\Presentation\Api\AccessApiEntry;
use Kcms\Features\Activity\Presentation\Api\ActivityApiEntry;
use Kcms\Features\Birthdays\Presentation\Api\BirthdaysApiEntry;
use Kcms\Features\Files\Presentation\Api\FilesApiEntry;
use Kcms\Features\Members\Presentation\Api\MembersApiEntry;
use Kcms\Features\Omnisearch\Presentation\Api\OmnisearchApiEntry;
use Kcms\Features\Semesters\Presentation\Api\SemestersApiEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The manual benchmark of ADR 045: run it with
 * `docker compose run --rm php composer benchmark`. It seeds an
 * installation of the size of BenchmarkFixture, calls representative
 * read operations in-process through the kernel (no loopback, ADR 024),
 * and prints p50, p95, maximum, and the average queries per case. It
 * fails when the p95 of a case exceeds its operation's budget.
 *
 * Each request opens its own kernel, as a PHP request on the host does,
 * and is timed from before the kernel opens until its response is sent;
 * the work after the response is not part of it. The installation is
 * not the development release, so Doctrine caches its metadata as in
 * production, and it runs in debug mode, because only then does the
 * kernel send its query count in the Server-Timing header.
 *
 * The installation lives in a database of its own, which root creates
 * and drops, and a temporary data directory, so the development
 * database stays untouched.
 *
 * @internal
 *
 * @coversNothing
 */
final class OperationBudgetsTest extends TestCase
{
    private const int WARM_UPS = 3;

    private const int RUNS = 30;

    private const string DATABASE_PREFIX = 'kcms_benchmark_';

    private const string RELEASE = 'benchmark';

    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const array OMNISEARCH_KINDS = ['member', 'semester', 'charge', 'office', 'file'];

    private Persistence $root;

    private string $database;

    private TemporaryDirectory $data;

    private InstallationPaths $paths;

    /** @var array<string, string> */
    private array $environment;

    protected function setUp(): void
    {
        $host = self::env('DB_HOST');
        $rootPassword = self::env('DB_ROOT_PASSWORD');
        if ('' === $host || '' === $rootPassword) {
            self::fail('The benchmark needs the database and DB_ROOT_PASSWORD: run it with `docker compose run --rm php composer benchmark`.');
        }
        $this->root = new Persistence(ConfigurationFixtures::database($host, self::port(), self::env('DB_NAME'), 'root', $rootPassword), sys_get_temp_dir(), developmentMode: true);
        $connection = $this->root->connection();
        // A killed run skips tearDown() and leaves its database behind.
        foreach ($connection->fetchFirstColumn('SHOW DATABASES LIKE ?', [self::DATABASE_PREFIX.'%']) as $leftover) {
            self::assertIsString($leftover);
            $connection->executeStatement('DROP DATABASE `'.$leftover.'`');
        }
        $this->database = self::DATABASE_PREFIX.bin2hex(random_bytes(4));
        $connection->executeStatement('CREATE DATABASE `'.$this->database.'`');
        $connection->executeStatement(sprintf("GRANT ALL ON `%s`.* TO '%s'@'%%'", $this->database, self::env('DB_USER')));

        $this->data = new TemporaryDirectory();
        $this->paths = ConfigurationFixtures::paths(dirname(__DIR__, 3), $this->data->path, self::RELEASE);
        $this->environment = array_filter(getenv(), is_string(...));
        $settings = ConfigurationFixtures::database($host, self::port(), $this->database, self::env('DB_USER'), self::env('DB_PASSWORD'));
        $config = new ConfigurationStore($this->paths->configDirectory());
        self::assertNull($config->write('database', ['host' => $settings->host, 'port' => $settings->port, 'name' => $settings->name, 'user' => $settings->user, 'password' => $settings->password]));
        self::assertNull($config->write('installation', ['progress' => 'installed']));
        self::assertNull($config->write('instance', ['debug' => true]));
    }

    protected function tearDown(): void
    {
        $this->root->connection()->executeStatement('DROP DATABASE IF EXISTS `'.$this->database.'`');
        $this->root->connection()->close();
        $this->data->remove();
    }

    public function testEveryOperationStaysWithinItsBudget(): void
    {
        $started = hrtime(true);
        $persistence = new Persistence(ConfigurationFixtures::database(self::env('DB_HOST'), self::port(), $this->database, self::env('DB_USER'), self::env('DB_PASSWORD')), sys_get_temp_dir(), developmentMode: false);
        self::assertIsList(new MigrationRunner($persistence, new NullLogger())->migrate(MigrationSet::core($this->paths)));
        $kernel = $this->kernel();
        self::assertNull($kernel->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
        self::close($kernel);
        $userId = $persistence->connection()->fetchOne('SELECT id FROM access_user WHERE email = ?', [self::EMAIL]);
        self::assertIsString($userId);
        $data = BenchmarkFixture::seed($persistence->connection(), $this->paths->storageDirectory().'/core/files', $userId);
        $persistence->connection()->close();
        $seconds = (hrtime(true) - $started) / 1e9;
        fwrite(STDOUT, sprintf(
            "\n\nFixture: %d semesters, %d members, %d Chargen and Ämter held, %d files and folders, built in %.1f s.\n",
            BenchmarkFixture::SEMESTERS,
            BenchmarkFixture::MEMBERS,
            BenchmarkFixture::ASSIGNMENTS,
            BenchmarkFixture::FILES_AND_FOLDERS,
            $seconds,
        ));

        $token = $this->login();
        $budgets = $this->budgets();
        $cases = [];
        foreach (self::cases($data) as [$label, $operation, $body]) {
            $case = new OperationTimings($label, $operation, $budgets->budget($operation));
            for ($run = 0; $run < self::WARM_UPS + self::RUNS; ++$run) {
                [$durationMs, $queries, $databaseMs] = $this->measure($operation, $body, $token);
                if ($run >= self::WARM_UPS) {
                    $case->add($durationMs, $queries, $databaseMs);
                }
            }
            $cases[] = $case;
        }

        fwrite(STDOUT, sprintf("%d runs per case after %d warm-ups, peak memory %d MB.\n\n", self::RUNS, self::WARM_UPS, intdiv(memory_get_peak_usage(), 1_048_576)).OperationTimings::table($cases)."\n");
        $over = array_map(static fn (OperationTimings $case): string => $case->label, array_values(array_filter($cases, static fn (OperationTimings $case): bool => $case->isOverBudget())));
        self::assertSame([], $over, 'The p95 of these cases exceeds the budget of their operation.');
    }

    /**
     * The read operations that members and administrators call most, each
     * with a request typical of the app: the label, the operation, and
     * the request body.
     *
     * @return list<array{string, string, array<string, mixed>}>
     */
    private static function cases(BenchmarkData $data): array
    {
        $memberSearch = ['phrases' => [], 'excluded' => [], 'statuses' => ['names' => [], 'none' => false, 'negated' => false], 'sort' => ['field' => 'relevance', 'direction' => 'desc'], 'offset' => 0, 'limit' => 50];
        $assignmentSearch = ['phrases' => [], 'excluded' => [], 'members' => [], 'semesters' => [], 'positions' => [], 'kinds' => [], 'discharged' => null, 'starts' => [], 'sort' => ['field' => 'relevance', 'direction' => 'desc'], 'offset' => 0, 'limit' => 50];
        $semesterSearch = ['phrases' => [], 'excluded' => [], 'starts' => [], 'ends' => [], 'sort' => ['field' => 'relevance', 'direction' => 'desc'], 'offset' => 0, 'limit' => 50];
        $fileSearch = ['phrases' => [], 'excluded' => [], 'folders' => [], 'uploadedBy' => [], 'changedBy' => [], 'formats' => [], 'uploaded' => [], 'changed' => [], 'sort' => ['field' => 'relevance', 'direction' => 'desc'], 'offset' => 0, 'limit' => 50];

        return [
            ['session', 'v1/access.session.get', []],
            ['member list', 'v1/members.list', []],
            ['member directory', 'v1/members.directory', []],
            ['member search', 'v1/members.search', ['words' => ['müll']] + $memberSearch],
            ['member', 'v1/members.get', ['id' => $data->member]],
            ['birthdays of a month', 'v1/birthdays.list', ['from' => '2026-12-01', 'to' => '2027-01-01']],
            ['semester list', 'v1/semesters.list', []],
            ['newest semester', 'v1/semesters.get', ['id' => $data->newestSemester]],
            ['semester search', 'v1/semesters.search', ['words' => ['1999']] + $semesterSearch],
            ['positions of a member', 'v1/semesters.positions.ofMember', ['memberId' => $data->member]],
            ['assignment search', 'v1/semesters.assignments.search', ['words' => ['senior']] + $assignmentSearch],
            ['root folders', 'v1/files.list', ['directoryId' => null]],
            ['largest folder', 'v1/files.list', ['directoryId' => $data->largestFolder]],
            ['small folder', 'v1/files.list', ['directoryId' => $data->smallFolder]],
            ['file search', 'v1/files.search', ['words' => ['protokolle']] + $fileSearch],
            ['search: last name', 'v1/omnisearch.query', self::omnisearch(['Weber'])],
            ['search: Biername', 'v1/omnisearch.query', self::omnisearch(['Perkeo'])],
            ['search: semester', 'v1/omnisearch.query', self::omnisearch(['WS', '1999'])],
            ['search: typo', 'v1/omnisearch.query', self::omnisearch(['Hofmnn'])],
            ['search: Charge', 'v1/omnisearch.query', self::omnisearch(['Senior'])],
            ['log', 'v1/activity.log.list', ['minLevel' => 'info']],
        ];
    }

    /**
     * A query of the global search over every kind, as the app sends it.
     *
     * @param list<string> $words
     *
     * @return array<string, mixed>
     */
    private static function omnisearch(array $words): array
    {
        return ['kinds' => array_map(
            static fn (string $kind): array => ['kind' => $kind, 'criteria' => [['words' => $words, 'phrases' => [], 'excluded' => [], 'filters' => [], 'dates' => []]]],
            self::OMNISEARCH_KINDS,
        )];
    }

    /**
     * One request through a kernel of its own, timed from before the
     * kernel opens until the response is sent.
     *
     * @param array<string, mixed> $body
     *
     * @return array{float, int, int} the duration in milliseconds, the queries, and the database time in milliseconds
     */
    private function measure(string $operation, array $body, string $token): array
    {
        $request = self::request($operation, $body, $token);
        $start = new RequestStart(microtime(true));
        $begun = hrtime(true);
        $kernel = $this->kernel();
        $sent = null;
        $durationNs = 0;
        $kernel->serveApi($request, static function (Response $response) use (&$sent, &$durationNs, $begun): void {
            $durationNs = hrtime(true) - $begun;
            $sent = $response;
        }, $start);
        self::close($kernel);

        self::assertInstanceOf(Response::class, $sent);
        self::assertSame(200, $sent->status, $operation.': '.$sent->body);
        $timing = $sent->header('Server-Timing') ?? '';
        self::assertSame(1, preg_match('/db;dur=(\d+);desc="(\d+) queries"/', $timing, $match), 'The kernel sends Server-Timing in debug mode: '.$timing);

        return [$durationNs / 1e6, (int) $match[2], (int) $match[1]];
    }

    private function login(): string
    {
        $kernel = $this->kernel();
        $response = $kernel->respondToApi(self::request('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], null));
        self::close($kernel);
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $response->header('Set-Cookie') ?? '', $match), $response->body);

        return $match[1];
    }

    /**
     * The registry of the measured operations, built from the same API
     * entries as the kernel's, so each case is judged by the budget its
     * operation declares.
     */
    private function budgets(): OperationRegistry
    {
        $kernel = $this->kernel();
        $registry = new OperationRegistry();
        $registry->registerRoutes(new AccessApiEntry($kernel->access() ?? self::fail('No Access facade.')));
        $registry->registerRoutes(new MembersApiEntry($kernel->members() ?? self::fail('No Members facade.')));
        $registry->registerRoutes(new BirthdaysApiEntry($kernel->birthdays() ?? self::fail('No Birthdays facade.')));
        $registry->registerRoutes(new SemestersApiEntry($kernel->semesters() ?? self::fail('No Semesters facade.')));
        $registry->registerRoutes(new FilesApiEntry($kernel->files() ?? self::fail('No Files facade.')));
        $registry->registerRoutes(new OmnisearchApiEntry($kernel->omnisearch() ?? self::fail('No Omnisearch facade.')));
        $registry->registerRoutes(new ActivityApiEntry($kernel->activity() ?? self::fail('No Activity facade.')));
        self::close($kernel);

        return $registry;
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function request(string $operation, array $body, ?string $token): Request
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }

        return new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10');
    }

    private function kernel(): Kernel
    {
        $kernel = Kernel::open($this->paths, $this->environment);
        self::assertInstanceOf(Kernel::class, $kernel);

        return $kernel;
    }

    /**
     * Writes the kernel's log and closes its connection. The log's
     * shutdown hook keeps the kernel alive until the process ends, and
     * the connections of all of them would exceed the database's limit.
     */
    private static function close(Kernel $kernel): void
    {
        $kernel->log()->flush();
        $kernel->persistence()?->connection()->close();
    }

    private static function env(string $name): string
    {
        return (string) getenv($name);
    }

    private static function port(): int
    {
        return (int) (getenv('DB_PORT') ?: '3306');
    }
}
