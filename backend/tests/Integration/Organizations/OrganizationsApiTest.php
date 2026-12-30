<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Organizations;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * The register of Korporationen through the kernel against the database
 * (PRD 015). Every API response is checked against the bundled spec. The
 * test removes the rows it creates, so the development data survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class OrganizationsApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The IDs of the test's organizations all start with this. */
    private const string ID_PREFIX = 'e0e00000-0000-4000-8000-';

    /** Colours of the shipped palette. */
    private const string WHITE = 'c0100000-0000-4000-8000-000000000001';

    private const string BLACK = 'c0100000-0000-4000-8000-000000000002';

    private const string GREEN = 'c0100000-0000-4000-8000-000000000009';

    private const string GOLD = 'c0100000-0000-4000-8000-000000000012';

    private const string SILVER = 'c0100000-0000-4000-8000-000000000014';

    private string $dataDirectory;

    private string $token = '';

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeTestOrganizations();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-organizations-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $this->removeTestOrganizations();
        $this->restoreAccessRows();
        $connection = $this->persistence->connection();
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

    public function testTheRegisterNeedsASession(): void
    {
        self::assertSame(401, $this->call('v1/organizations.list', [])->status);
    }

    public function testTheRegisterListsEveryOrganizationByNameWithItsColours(): void
    {
        $this->organization(1, 'Zollern', 'Tübingen', 'active', ['type' => 'KStV', 'abbreviation' => 'Zo', 'umbrella' => 'KV', 'umbrella_number' => '42']);
        $this->stripes(1, [self::BLACK, self::WHITE, self::GOLD]);
        $this->organization(2, 'Askania-Burgundia', 'Berlin', 'suspended', ['ground_id' => self::GREEN, 'percussion_top_id' => self::SILVER, 'percussion_bottom_id' => self::SILVER]);
        $this->stripes(2, [self::WHITE, self::BLACK]);
        $this->organization(3, 'Ährenfeld', 'Bonn', 'dissolved', ['type' => 'Ortszirkel']);

        $organizations = array_values(array_filter(
            self::entries($this->call('v1/organizations.list', [], $this->token), 'organizations'),
            static fn (array $organization): bool => is_string($organization['id'] ?? null) && str_starts_with($organization['id'], self::ID_PREFIX),
        ));

        self::assertSame(['Ährenfeld', 'Askania-Burgundia', 'Zollern'], array_column($organizations, 'name'), 'The names sort in the collation order, Ä as A.');
        self::assertSame([
            'id' => self::ID_PREFIX.'000000000001',
            'slug' => 'test-organization-1',
            'type' => 'KStV',
            'name' => 'Zollern',
            'abbreviation' => 'Zo',
            'city' => 'Tübingen',
            'umbrella' => 'KV',
            'umbrellaNumber' => '42',
            'status' => 'active',
            'colours' => [
                'stripes' => [
                    ['id' => self::BLACK, 'name' => 'Schwarz', 'adjective' => 'schwarz', 'invariable' => false, 'drawing' => '#1C1B1F'],
                    ['id' => self::WHITE, 'name' => 'Weiß', 'adjective' => 'weiß', 'invariable' => false, 'drawing' => '#FFFFFF'],
                    ['id' => self::GOLD, 'name' => 'Gold', 'adjective' => 'golden', 'invariable' => false, 'drawing' => '#D4A72C'],
                ],
                'ground' => null,
                'percussionTop' => null,
                'percussionBottom' => null,
            ],
        ], $organizations[2]);
        $askania = $organizations[1]['colours'] ?? null;
        self::assertIsArray($askania);
        self::assertSame(['suspended', [self::WHITE, self::BLACK]], [$organizations[1]['status'], array_column(self::list($askania['stripes'] ?? null), 'id')]);
        self::assertSame([self::GREEN, self::SILVER, self::SILVER], [self::list($askania['ground'] ?? null)['id'] ?? null, self::list($askania['percussionTop'] ?? null)['id'] ?? null, self::list($askania['percussionBottom'] ?? null)['id'] ?? null]);
        self::assertSame([null, null, 'dissolved'], [$organizations[0]['colours'], $organizations[0]['abbreviation'], $organizations[0]['status']], 'An organization without stripes has no colours.');
    }

    /**
     * @param array<string, string> $fields further columns
     */
    private function organization(int $number, string $name, string $city, string $status, array $fields = []): void
    {
        $columns = ['id' => self::ID_PREFIX.sprintf('%012d', $number), 'slug' => 'test-organization-'.$number, 'name' => $name, 'city' => $city, 'status' => $status] + $fields;
        $this->persistence->connection()->executeStatement(
            'INSERT INTO organizations_organization ('.implode(', ', array_keys($columns)).') VALUES ('.implode(', ', array_fill(0, count($columns), '?')).')',
            array_values($columns),
        );
    }

    /**
     * @param list<string> $colours from top to bottom
     */
    private function stripes(int $number, array $colours): void
    {
        foreach ($colours as $position => $colour) {
            $this->persistence->connection()->executeStatement(
                'INSERT INTO organizations_stripe (organization_id, position, colour_id) VALUES (?, ?, ?)',
                [self::ID_PREFIX.sprintf('%012d', $number), $position, $colour],
            );
        }
    }

    /** Stripes go with their organization. */
    private function removeTestOrganizations(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM organizations_organization WHERE id LIKE ?', [self::ID_PREFIX.'%']);
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body, ?string $token = null): Response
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
        $kernel = Kernel::open(
            ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->dataDirectory, InstallationPaths::DEVELOPMENT_RELEASE),
            array_filter(getenv(), is_string(...)),
        );
        self::assertInstanceOf(Kernel::class, $kernel);
        $this->kernels[] = $kernel;

        return $kernel;
    }

    /**
     * @return array<mixed>
     */
    private static function list(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }

    /**
     * @return list<array<mixed>>
     */
    private static function entries(Response $response, string $key): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);
        $entries = is_array($body) ? $body[$key] ?? null : null;
        self::assertIsArray($entries);

        return array_values(array_filter($entries, is_array(...)));
    }
}
