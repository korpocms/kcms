<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Access;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\CreatedDevice;
use Kcms\Features\Access\Domain\PublicApi\CreateDeviceFailure;
use Kcms\Features\Access\Domain\PublicApi\DevicePrincipalFailure;
use Kcms\Features\Access\Domain\PublicApi\DeviceView;
use Kcms\Features\Access\Domain\PublicApi\RevokeDeviceFailure;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use Psr\Log\NullLogger;

/**
 * The devices that sync contacts (ADR 046), through the API, the facade,
 * and the contacts sync entry against the database. Every API response is
 * checked against the bundled spec.
 *
 * @internal
 *
 * @coversNothing
 */
final class DevicesTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const int NINETY_DAYS = 90 * 86400;

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-devices-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $this->restoreAccessRows();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testADeviceIsAddedListedAndRevoked(): void
    {
        $session = $this->login();

        $created = $this->call('v1/access.devices.create', ['name' => ' Annas iPhone '], $session);

        self::assertSame(200, $created->status);
        self::assertSame('no-store', $created->header('Cache-Control'));
        $body = self::body($created);
        self::assertSame(self::EMAIL, $body['username']);
        self::assertIsString($body['password']);
        self::assertMatchesRegularExpression('/^[0-9a-z]{4}(-[0-9a-z]{4}){5}$/D', $body['password']);
        $device = $body['device'];
        self::assertIsArray($device);
        self::assertSame(['Annas iPhone', null], [$device['name'], $device['lastUsedAt']]);

        $list = $this->call('v1/access.devices.list', [], $session);
        self::assertSame(['devices' => [$device]], self::body($list));
        self::assertStringNotContainsString($body['password'], $list->body);

        self::assertSame(['devices' => []], self::body($this->call('v1/access.devices.revoke', ['id' => $device['id']], $session)));
        $again = $this->call('v1/access.devices.revoke', ['id' => $device['id']], $session);
        self::assertSame([422, 15], [$again->status, self::body($again)['code']]);
    }

    public function testRefusedDevicesAreBusinessErrors(): void
    {
        $session = $this->login();

        foreach (['  ', str_repeat('a', 101)] as $name) {
            $invalid = $this->call('v1/access.devices.create', ['name' => $name], $session);
            self::assertSame([422, 13], [$invalid->status, self::body($invalid)['code']]);
        }
        for ($i = 0; $i < 10; ++$i) {
            self::assertSame(200, $this->call('v1/access.devices.create', ['name' => "Gerät {$i}"], $session)->status);
        }
        $eleventh = $this->call('v1/access.devices.create', ['name' => 'Gerät 10'], $session);
        self::assertSame([422, 14], [$eleventh->status, self::body($eleventh)['code']]);
    }

    public function testDevicesNeedASession(): void
    {
        self::assertSame(401, $this->call('v1/access.devices.list', [])->status);
        self::assertSame(401, $this->call('v1/access.devices.create', ['name' => 'iPhone'])->status);
        self::assertSame(401, $this->call('v1/access.devices.revoke', ['id' => 'd-1'])->status);
    }

    public function testOnlyTheHashOfThePasswordIsStored(): void
    {
        $created = $this->create($this->facadeOf($this->createUser('ben@verein.example', 'Ben')));

        $rows = $this->persistence->connection()->fetchAllAssociative('SELECT * FROM access_device');

        self::assertCount(1, $rows);
        $plain = str_replace('-', '', $created->password);
        self::assertSame(hash('sha256', $plain), $rows[0]['password_hash']);
        $stored = json_encode($rows, JSON_THROW_ON_ERROR);
        self::assertStringNotContainsString($plain, $stored);
        self::assertStringNotContainsString($created->password, $stored);
    }

    public function testDevicesOfOthersAreNeitherListedNorRevoked(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        // Stored times have whole seconds, as the frozen clock has.
        $ben = $this->facadeOf($benId, new FrozenClock());
        $cara = $this->facadeOf($this->createUser('cara@verein.example', 'Cara'));
        $device = $this->create($ben)->device;

        self::assertSame([], $cara->devices());
        self::assertSame(RevokeDeviceFailure::UnknownDevice, $cara->revokeDevice($device->id));
        self::assertEquals([$device], $ben->devices());
    }

    public function testTheNewestDeviceComesFirstAndRevokedOnesFreeAPlace(): void
    {
        $clock = new FrozenClock();
        $ben = $this->facadeOf($this->createUser('ben@verein.example', 'Ben'), $clock);
        $devices = [];
        for ($i = 0; $i < 10; ++$i) {
            $devices[] = $this->create($ben, "Gerät {$i}")->device;
            $clock->advance(60);
        }

        self::assertEquals(array_reverse($devices), $ben->devices());
        self::assertSame(CreateDeviceFailure::TooManyDevices, $ben->createDevice('Gerät 10'));
        self::assertNull($ben->revokeDevice($devices[0]->id));
        $this->create($ben, 'Gerät 10');
    }

    public function testADevicePasswordHasThePrincipalOfItsAccount(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $ben = $this->facadeOf($benId);
        $password = $this->create($ben)->password;

        self::assertEquals($ben->accountPrincipal($benId), $ben->devicePrincipal($password));
        self::assertSame($benId, self::principal($ben, strtoupper(str_replace('-', ' ', $password)))->user?->value);
        self::assertSame(DevicePrincipalFailure::UnknownDevice, $ben->devicePrincipal('0123-4567-89ab-cdef-ghjk-mnpq'));
    }

    public function testARevokedDeviceIsAnonymousForNinetyDaysAndThenUnknown(): void
    {
        $clock = new FrozenClock();
        $ben = $this->facadeOf($this->createUser('ben@verein.example', 'Ben'), $clock);
        $created = $this->create($ben);
        self::assertNull($ben->revokeDevice($created->device->id));

        $clock->advance(self::NINETY_DAYS - 1);
        self::assertTrue(self::principal($ben, $created->password)->isAnonymous());
        self::assertNull($this->persistence->connection()->fetchOne('SELECT last_used_at FROM access_device'), 'The use of a revoked device is not recorded.');
        $clock->advance(1);
        self::assertSame(DevicePrincipalFailure::UnknownDevice, $ben->devicePrincipal($created->password), 'The row is still there, but it has expired.');
    }

    public function testADeviceOfABlockedAccountIsAnonymous(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $ben = $this->facadeOf($benId);
        $password = $this->create($ben)->password;

        self::assertNull($this->administrator()->setBlocked($benId, true));

        self::assertTrue(self::principal($ben, $password)->isAnonymous());
    }

    public function testTheLastUseIsStoredAtMostEveryFifteenMinutes(): void
    {
        $clock = new FrozenClock();
        $ben = $this->facadeOf($this->createUser('ben@verein.example', 'Ben'), $clock);
        $password = $this->create($ben)->password;
        $first = $clock->now();

        self::principal($ben, $password);
        self::assertEquals($first, self::onlyDevice($ben)->lastUsedAt);
        $clock->advance(899);
        self::principal($ben, $password);
        self::assertEquals($first, self::onlyDevice($ben)->lastUsedAt);
        $clock->advance(1);
        self::principal($ben, $password);
        self::assertEquals($clock->now(), self::onlyDevice($ben)->lastUsedAt);
    }

    public function testDevicesEndWithTheirAccount(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $ben = $this->facadeOf($benId);
        $password = $this->create($ben)->password;

        $this->persistence->connection()->executeStatement('DELETE FROM access_user WHERE id = ?', [$benId]);

        self::assertSame(DevicePrincipalFailure::UnknownDevice, $ben->devicePrincipal($password));
    }

    public function testContactsSyncLogsInWithTheDevicePasswordButOffersNothingYet(): void
    {
        $benId = $this->createUser('ben@verein.example', 'Ben');
        $password = $this->create($this->facadeOf($benId))->password;

        foreach (['PROPFIND', 'REPORT', 'GET'] as $method) {
            $kernel = $this->kernel();
            $response = $kernel->respondToDav(self::sync($method, $password));

            // Never a success: an app would take it for an empty address book.
            self::assertSame(501, $response->status);
            self::assertStringContainsString('Contacts sync is not available yet.', $response->body);
            self::assertSame($benId, $kernel->security()->principal()->user?->value);
        }
    }

    public function testContactsSyncOfARevokedDeviceIsAnonymous(): void
    {
        $ben = $this->facadeOf($this->createUser('ben@verein.example', 'Ben'));
        $created = $this->create($ben);
        self::assertNull($ben->revokeDevice($created->device->id));
        $kernel = $this->kernel();

        self::assertSame(501, $kernel->respondToDav(self::sync('PROPFIND', $created->password))->status);
        self::assertTrue($kernel->security()->principal()->isAnonymous());
    }

    public function testContactsSyncRefusesAnUnknownPassword(): void
    {
        $response = $this->kernel()->respondToDav(self::sync('PROPFIND', '0123-4567-89ab-cdef-ghjk-mnpq'));

        self::assertSame(401, $response->status);
        self::assertSame('Basic realm="KCMS", charset="UTF-8"', $response->header('WWW-Authenticate'));
        self::assertStringContainsString('The device password is unknown.', $response->body, 'The text tells that the login header reached PHP.');
    }

    public function testNoPasswordOfADeviceIsEverLogged(): void
    {
        $session = $this->login();
        $kernel = $this->kernel();
        $sent = null;
        $kernel->serveApi(self::apiRequest('v1/access.devices.create', ['name' => 'iPhone'], $session), static function (Response $response) use (&$sent): void {
            $sent = $response;
        });
        self::assertInstanceOf(Response::class, $sent);
        $password = self::body($sent)['password'];
        self::assertIsString($password);
        $this->kernel()->serveDav(self::sync('PROPFIND', $password), static function (): void {});
        $this->kernel()->serveDav(self::sync('PROPFIND', 'mnpq-4567-89ab-cdef-ghjk-0123'), static function (): void {});

        $entries = [];
        foreach ($this->kernels as $opened) {
            $opened->log()->flush();
            $entries = [...$entries, ...$this->persistence->connection()->fetchAllAssociative('SELECT * FROM core_log WHERE correlation = ?', [$opened->log()->correlationId()])];
        }
        $log = json_encode($entries, JSON_THROW_ON_ERROR | JSON_UNESCAPED_SLASHES);
        self::assertStringContainsString('Device added', $log);
        self::assertStringContainsString('"dav', str_replace('\\', '', $log));
        foreach ([$password, 'mnpq-4567-89ab-cdef-ghjk-0123'] as $secret) {
            $plain = str_replace('-', '', $secret);
            foreach ([$secret, $plain, hash('sha256', $plain), base64_encode(self::EMAIL.':'.$secret)] as $form) {
                self::assertStringNotContainsString($form, $log);
            }
        }
    }

    private function login(): string
    {
        $setCookie = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD])->header('Set-Cookie') ?? '';
        self::assertSame(1, preg_match('/^__Host-kcms-session=([A-Za-z0-9_-]{43});/', $setCookie, $match));

        return $match[1];
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $session = null): Response
    {
        $response = $this->kernel()->respondToApi(self::apiRequest($operation, $body, $session));
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    /**
     * @param array<string, mixed> $body
     */
    private static function apiRequest(string $operation, array $body, ?string $session): Request
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
        if (null !== $session) {
            $headers['cookie'] = '__Host-kcms-session='.$session;
        }

        return new Request('POST', '/api/'.$operation, $headers, json_encode((object) $body, JSON_THROW_ON_ERROR), remoteAddress: '192.0.2.10');
    }

    private static function sync(string $method, string $password): Request
    {
        return new Request($method, '/dav/books/members/', ['authorization' => 'Basic '.base64_encode(self::EMAIL.':'.$password)]);
    }

    private function create(AccessFacade $access, string $name = 'iPhone'): CreatedDevice
    {
        $created = $access->createDevice($name);
        self::assertInstanceOf(CreatedDevice::class, $created);

        return $created;
    }

    private static function principal(AccessFacade $access, string $password): Principal
    {
        $principal = $access->devicePrincipal($password);
        self::assertInstanceOf(Principal::class, $principal);

        return $principal;
    }

    private static function onlyDevice(AccessFacade $access): DeviceView
    {
        $devices = $access->devices();
        self::assertIsArray($devices);
        self::assertCount(1, $devices);

        return $devices[0];
    }

    private function createUser(string $email, string $displayName): string
    {
        $id = $this->administrator()->createUser($email, $displayName);
        self::assertIsString($id);

        return $id;
    }

    private function administrator(): AccessFacade
    {
        return $this->facadeOf('u-administrator', permissions: [AccessPermission::ManageUsers->value, AccessPermission::AdministerUsers->value]);
    }

    /**
     * The Access facade of a logged-in account.
     *
     * @param list<string> $permissions
     */
    private function facadeOf(string $userId, ?Clock $clock = null, array $permissions = []): AccessFacade
    {
        $kernel = $this->kernel();
        $mailer = $kernel->mailer();
        self::assertNotNull($mailer);
        $reference = UserReference::parse($userId);
        self::assertInstanceOf(UserReference::class, $reference);
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user($reference, $permissions));

        return new AccessFacade($this->persistence, $clock ?? $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, AccessPermission::cases(), []);
    }

    private function kernel(): Kernel
    {
        $environment = array_filter(getenv(), is_string(...));
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE), $environment);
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
        $body = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }
}
