<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Access;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * Login, session, and logout through the kernel against the database
 * (ADR 027, ADR 030). Every response is checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string COOKIE = '__Host-kcms-session';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths()));
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-access-'.bin2hex(random_bytes(4));
        // A finished setup (ADR 025): only then are the Access operations routed.
        new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']);
        $this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD);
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
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testALoginStartsASessionUntilLogout(): void
    {
        $login = $this->call('v1/access.login', ['email' => 'Anna@Verein.example', 'password' => self::PASSWORD]);

        self::assertSame(200, $login->status);
        $setCookie = $login->header('Set-Cookie') ?? '';
        self::assertMatchesRegularExpression('/^__Host-kcms-session=[A-Za-z0-9_-]{43}; Path=\/; Secure; HttpOnly; SameSite=Lax$/', $setCookie);
        $token = self::token($setCookie);
        self::assertSame(['displayName' => 'Anna', 'email' => self::EMAIL], self::body($login)['user']);
        $permissions = self::body($login)['permissions'];
        self::assertIsArray($permissions);
        self::assertContains('access.users.manage', $permissions);

        $session = $this->call('v1/access.session.get', [], $token);
        self::assertSame(self::body($login), self::body($session));

        $logout = $this->call('v1/access.logout', [], $token);
        self::assertSame(200, $logout->status);
        self::assertStringStartsWith('__Host-kcms-session=; Max-Age=0; Path=/', $logout->header('Set-Cookie') ?? '');

        self::assertSame(['user' => null, 'permissions' => ['registration.requests.submit']], self::body($this->call('v1/access.session.get', [], $token)));
    }

    public function testWithoutASessionTheCallerIsAVisitor(): void
    {
        self::assertSame(['user' => null, 'permissions' => ['registration.requests.submit']], self::body($this->call('v1/access.session.get', [])));
        self::assertSame(['user' => null, 'permissions' => ['registration.requests.submit']], self::body($this->call('v1/access.session.get', [], str_repeat('A', 43))));
    }

    public function testALoginReplacesTheSessionItWasSentWith(): void
    {
        $first = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '');

        $second = self::token($this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], $first)->header('Set-Cookie') ?? '');

        self::assertNotSame($first, $second);
        self::assertNull(self::body($this->call('v1/access.session.get', [], $first))['user']);
        self::assertNotNull(self::body($this->call('v1/access.session.get', [], $second))['user']);
    }

    public function testWrongPasswordsAndUnknownAccountsGetTheSameBusinessError(): void
    {
        $wrongPassword = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => 'wrong password!']);
        $unknownAccount = $this->call('v1/access.login', ['email' => 'nobody@verein.example', 'password' => self::PASSWORD]);

        self::assertSame(422, $wrongPassword->status);
        self::assertSame(1, self::body($wrongPassword)['code']);
        self::assertSame($wrongPassword->body, $unknownAccount->body);
        self::assertNull($wrongPassword->header('Set-Cookie'));
    }

    public function testRepeatedFailuresAreThrottled(): void
    {
        for ($i = 0; $i < 6; ++$i) {
            self::assertSame(422, $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => 'wrong password!'])->status);
        }

        $throttled = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);

        self::assertSame(429, $throttled->status);
        self::assertContains($throttled->header('Retry-After'), ['1', '2']);
    }

    public function testInvalidBodiesAreRejected(): void
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL]);

        self::assertSame(400, $response->status);
        self::assertSame([['pointer' => '/password', 'detail' => 'is required']], self::body($response)['errors']);
    }

    public function testRequestsFromForeignOriginsAreForbidden(): void
    {
        $response = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD], origin: 'https://evil.example');

        self::assertSame(403, $response->status);
        self::assertNull($response->header('Set-Cookie'));
    }

    /**
     * @param array<string, string> $body
     */
    private function call(string $operation, array $body, ?string $token = null, string $origin = 'https://kcms.test'): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => $origin, 'content-type' => 'application/json'];
        if (null !== $token) {
            $headers['cookie'] = 'theme=dark; '.self::COOKIE.'='.$token;
        }
        $kernel = $this->kernel();
        $response = $kernel->respondToApi(new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10'));

        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    private function kernel(): Kernel
    {
        $kernel = new Kernel(
            new InstallationPaths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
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

    private static function token(string $setCookie): string
    {
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $setCookie, $match));

        return $match[1];
    }
}
