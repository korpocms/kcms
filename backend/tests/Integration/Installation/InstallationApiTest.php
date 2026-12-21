<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Installation;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;

/**
 * The whole setup flow of ADR 025 through the kernel, from a fresh data
 * directory and document root to the first login. Every response is
 * checked against the bundled spec.
 *
 * The database is the shared development database (see DatabaseTestCase):
 * the core migrations may have run already, which the setup must accept,
 * and the users, sessions, and login attempts are set aside for the test
 * and restored afterwards, because the first administrator can only be
 * created while no user exists.
 *
 * @internal
 *
 * @coversNothing
 */
final class InstallationApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string CLAIM_COOKIE = '__Host-kcms-setup';

    private TemporaryDirectory $dataDirectory;

    private TemporaryDirectory $documentRoot;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->setAsideAccessRows();
        $this->dataDirectory = new TemporaryDirectory();
        $this->documentRoot = new TemporaryDirectory();
        mkdir($this->documentRoot->path);
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        $this->dataDirectory->remove();
        $this->documentRoot->remove();
        parent::tearDown();
    }

    public function testTheSetupEndsWithAnAdministratorWhoCanLogIn(): void
    {
        self::assertSame(['state' => 'unclaimed', 'database' => null], self::body($this->call('v1/installation.status', [])));
        $code = $this->setupCode();
        self::assertSame(404, $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], checkSpec: false)->status, 'Only the setup is routed.');

        $claim = $this->call('v1/installation.claim', ['code' => strtolower($code)]);
        self::assertSame(200, $claim->status);
        self::assertSame('claimed-by-you', self::body($claim)['state']);
        $token = self::claimToken($claim);

        $status = self::body($this->call('v1/installation.status', [], $token));
        self::assertSame('claimed-by-you', $status['state']);
        self::assertSame(['host', 'port', 'name', 'user'], array_keys((array) $status['database']), 'A development release suggests the connection, without the password.');
        self::assertSame(['state' => 'claimed-by-other', 'database' => null], self::body($this->call('v1/installation.status', [])));

        $early = $this->call('v1/installation.migrate', [], $token);
        self::assertSame([422, 4, 'Configure the database first.'], [$early->status, self::body($early)['code'], self::body($early)['detail']]);

        $wrongPassword = $this->call('v1/installation.database.configure', [...self::connection(), 'password' => 'wrong password'], $token);
        self::assertSame([422, 3], [$wrongPassword->status, self::body($wrongPassword)['code']]);
        self::assertMatchesRegularExpression('/^The database does not accept the connection: ./', self::detail($wrongPassword));
        self::assertFileDoesNotExist($this->dataDirectory->path.'/config/database.php');

        self::assertSame('database-configured', self::body($this->call('v1/installation.database.configure', self::connection(), $token))['state']);
        $early = $this->call('v1/installation.administrator.create', ['email' => self::EMAIL, 'displayName' => 'Anna', 'password' => self::PASSWORD], $token);
        self::assertSame([422, 4, 'Run the migrations first.'], [$early->status, self::body($early)['code'], self::body($early)['detail']]);
        self::assertSame('migrated', self::body($this->call('v1/installation.migrate', [], $token))['state']);
        self::assertSame('migrated', self::body($this->call('v1/installation.migrate', [], $token))['state'], 'Migrating again changes nothing.');

        $finished = $this->call('v1/installation.administrator.create', ['email' => self::EMAIL, 'displayName' => 'Anna', 'password' => self::PASSWORD], $token);
        self::assertSame(['state' => 'installed', 'database' => null], self::body($finished));
        self::assertStringStartsWith(self::CLAIM_COOKIE.'=; Max-Age=0; Path=/', $finished->header('Set-Cookie') ?? '');
        self::assertFileDoesNotExist($this->codeFile(), 'The setup code file is deleted.');

        self::assertSame(['state' => 'installed', 'database' => null], self::body($this->call('v1/installation.status', [], $token)));
        $again = $this->call('v1/installation.claim', ['code' => $code]);
        self::assertSame([422, 4, 'The setup is finished.'], [$again->status, self::body($again)['code'], self::body($again)['detail']]);
        self::assertFileDoesNotExist($this->codeFile(), 'No new code once installed.');

        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        self::assertSame(200, $login->status);
        self::assertSame(['displayName' => 'Anna', 'email' => self::EMAIL], self::body($login)['user']);
    }

    public function testAUserWithoutSchemaRightsIsRefused(): void
    {
        $this->call('v1/installation.status', []);
        $token = self::claimToken($this->call('v1/installation.claim', ['code' => $this->setupCode()]));
        $restricted = new RestrictedDatabaseUser();
        $restricted->create();

        try {
            $response = $this->call('v1/installation.database.configure', [...self::connection(), 'user' => RestrictedDatabaseUser::USER, 'password' => $restricted->password], $token);
        } finally {
            $restricted->drop();
            $restricted->close();
        }

        self::assertSame([422, 6], [$response->status, self::body($response)['code']]);
        self::assertMatchesRegularExpression('/^The database user may not create tables: ./', self::detail($response));
        self::assertFileDoesNotExist($this->dataDirectory->path.'/config/database.php');
    }

    public function testStepsNeedTheClaim(): void
    {
        $this->call('v1/installation.status', []);

        $withoutClaim = $this->call('v1/installation.migrate', []);
        $forgedClaim = $this->call('v1/installation.database.configure', self::connection(), str_repeat('A', 43));

        self::assertSame([422, 2, 'Claim the setup with the setup code first.'], [$withoutClaim->status, self::body($withoutClaim)['code'], self::body($withoutClaim)['detail']]);
        self::assertSame([422, 2], [$forgedClaim->status, self::body($forgedClaim)['code']]);
        self::assertFileDoesNotExist($this->dataDirectory->path.'/config/database.php');
    }

    public function testWrongCodesAreRefusedAndThrottled(): void
    {
        $this->call('v1/installation.status', []);

        for ($i = 0; $i < 6; ++$i) {
            $wrong = $this->call('v1/installation.claim', ['code' => 'AAAA-AAAA-AAAA']);
            self::assertSame([422, 1, 'The setup code is wrong.'], [$wrong->status, self::body($wrong)['code'], self::body($wrong)['detail']]);
            self::assertNull($wrong->header('Set-Cookie'));
        }

        $throttled = $this->call('v1/installation.claim', ['code' => $this->setupCode()]);

        self::assertSame(429, $throttled->status);
        self::assertContains($throttled->header('Retry-After'), ['1', '2']);
    }

    public function testRequestsFromForeignOriginsAreForbidden(): void
    {
        $this->call('v1/installation.status', []);

        $response = $this->call('v1/installation.claim', ['code' => $this->setupCode()], origin: 'https://evil.example');

        self::assertSame(403, $response->status);
        self::assertNull($response->header('Set-Cookie'));
    }

    /**
     * @param array<string, int|string> $body
     */
    private function call(string $operation, array $body, ?string $claimToken = null, string $origin = 'https://kcms.test', bool $checkSpec = true): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $claimToken) {
            $headers['cookie'] = self::CLAIM_COOKIE.'='.$claimToken;
        }
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory->path, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
            $this->documentRoot->path,
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        // Its log is flushed and removed in tearDown(), before shutdown.
        $this->kernels[] = $kernel;
        $response = $kernel->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));

        if ($checkSpec) {
            ApiSpecification::bundled()->assertResponseMatches($operation, $response);
        }

        return $response;
    }

    /**
     * The connection of the development database, from the environment.
     *
     * @return array{host: string, port: int, name: string, user: string, password: string}
     */
    private static function connection(): array
    {
        return [
            'host' => (string) getenv('DB_HOST'),
            'port' => (int) (getenv('DB_PORT') ?: '3306'),
            'name' => (string) getenv('DB_NAME'),
            'user' => (string) getenv('DB_USER'),
            'password' => (string) getenv('DB_PASSWORD'),
        ];
    }

    private function codeFile(): string
    {
        return $this->documentRoot->path.'/kcms-setup-code.php';
    }

    private function setupCode(): string
    {
        $source = (string) file_get_contents($this->codeFile());
        self::assertSame(1, preg_match("/^return '([A-Z0-9-]+)';$/m", $source, $match), 'The setup code file holds a code.');

        return $match[1];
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

    private static function detail(Response $response): string
    {
        $detail = self::body($response)['detail'] ?? null;
        self::assertIsString($detail);

        return $detail;
    }

    private static function claimToken(Response $response): string
    {
        self::assertSame(1, preg_match('/^__Host-kcms-setup=([A-Za-z0-9_-]{43}); Path=\/; Secure; HttpOnly; SameSite=Lax$/', $response->header('Set-Cookie') ?? '', $match));

        return $match[1];
    }
}
