<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Organizations;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Organizations\Domain\PublicApi\ApplyImportDenied;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\PreviewImportDenied;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use Psr\Log\NullLogger;

/**
 * Importing organizations from a file through the kernel against the
 * database (PRD 015). Every API response is checked against the bundled
 * spec. The test removes the rows it creates, so the development data
 * survives.
 *
 * @internal
 *
 * @coversNothing
 */
final class ImportApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    /** The source of the test's files. */
    private const string SOURCE = 'kcms-import-test';

    /** The organization added by hand that the file takes over. */
    private const string HAND_MADE = 'e0e10000-0000-4000-8000-000000000001';

    /** The names of the test's organizations and colours all start with these. */
    private const string NAME_PREFIX = 'Testimport';

    private const string COLOUR_PREFIX = 'Testimportfarbe';

    private string $dataDirectory;

    private string $token = '';

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->removeTestRows();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-organizations-import-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $this->removeTestRows();
        $this->restoreAccessRows();
        $connection = $this->persistence->connection();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            // The log's shutdown hook keeps the kernel and its connection
            // alive until the process ends, so close it per test.
            $kernel->persistence()?->connection()->close();
        }
        @unlink($this->dataDirectory.'/upload.json');
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testImportingNeedsASession(): void
    {
        self::assertSame(401, $this->upload('v1/organizations.import.preview', self::file(), null)->status);
    }

    public function testThePreviewShowsWhatTheImportDoesWithoutSavingAnything(): void
    {
        $this->handMade();

        $preview = self::body($this->upload('v1/organizations.import.preview', self::file()));

        self::assertSame([
            ['key' => 'mutter', 'title' => 'KStV Testimport Mutter', 'city' => 'Bonn'],
            ['key' => 'tochter', 'title' => 'Testimport Tochter', 'city' => 'Köln'],
        ], $preview['added']);
        self::assertSame([['key' => 'eigene', 'title' => 'KStV Testimport Eigene', 'city' => 'bonn', 'cleared' => ['phone', 'motto']]], $preview['takenOver']);
        self::assertSame([], $preview['changed']);
        self::assertSame([], $preview['ambiguous']);
        self::assertSame(0, $preview['unchanged']);
        self::assertSame([self::COLOUR_PREFIX.' Mint'], $preview['unknownColours']);
        self::assertSame([['key' => 'tochter', 'field' => 'mergedInto', 'missing' => 'weg']], $preview['unresolved']);
        self::assertSame(0, $this->rows('SELECT COUNT(*) FROM organizations_organization WHERE import_source = ?', [self::SOURCE]));
        self::assertSame(0, $this->rows('SELECT COUNT(*) FROM organizations_colour WHERE name LIKE ?', [self::COLOUR_PREFIX.'%']));
    }

    public function testApplyingSavesTheFileAndImportingItAgainChangesNothing(): void
    {
        $this->handMade();

        $result = self::body($this->upload('v1/organizations.import.apply', self::file()));

        self::assertSame(['added' => 2, 'changed' => 0, 'takenOver' => 1, 'coloursAdded' => [self::COLOUR_PREFIX.' Mint']], $result);
        $rows = $this->persistence->connection()->fetchAllAssociativeIndexed(
            'SELECT import_key, id, name, phone, motto, mother_id, status FROM organizations_organization WHERE import_source = ? ORDER BY import_key',
            [self::SOURCE],
        );
        self::assertSame(['eigene', 'mutter', 'tochter'], array_keys($rows));
        self::assertSame(self::HAND_MADE, $rows['eigene']['id'], 'The organization added by hand is taken over.');
        self::assertSame([null, null], [$rows['eigene']['phone'], $rows['eigene']['motto']]);
        self::assertSame($rows['mutter']['id'], $rows['tochter']['mother_id']);
        self::assertSame(1, $this->rows('SELECT COUNT(*) FROM organizations_colour WHERE name = ? AND drawing IS NULL AND adjective = ?', [self::COLOUR_PREFIX.' Mint', mb_strtolower(self::COLOUR_PREFIX.' Mint')]));
        self::assertSame(2, $this->rows('SELECT COUNT(*) FROM organizations_stripe s JOIN organizations_organization o ON o.id = s.organization_id WHERE o.import_source = ?', [self::SOURCE]));

        $again = self::body($this->upload('v1/organizations.import.preview', self::file()));

        self::assertSame([[], [], [], 3, []], [$again['added'], $again['changed'], $again['takenOver'], $again['unchanged'], $again['unknownColours']]);
        self::assertSame(['added' => 0, 'changed' => 0, 'takenOver' => 0, 'coloursAdded' => []], self::body($this->upload('v1/organizations.import.apply', self::file())));
    }

    public function testALaterFileChangesOnlyTheFieldsItFills(): void
    {
        self::assertSame(200, $this->upload('v1/organizations.import.apply', self::file())->status);
        $this->persistence->connection()->executeStatement('UPDATE organizations_organization SET phone = ? WHERE import_source = ? AND import_key = ?', ['0228 99', self::SOURCE, 'mutter']);

        $later = self::file([['key' => 'MUTTER', 'name' => self::NAME_PREFIX.' Mutter neu', 'city' => 'Bonn', 'email' => 'mutter@example.org']]);
        $preview = self::body($this->upload('v1/organizations.import.preview', $later));

        self::assertSame([['key' => 'MUTTER', 'title' => self::NAME_PREFIX.' Mutter neu', 'city' => 'Bonn', 'fields' => ['name', 'email']]], $preview['changed']);
        self::assertSame(200, $this->upload('v1/organizations.import.apply', $later)->status);
        self::assertSame(
            ['name' => self::NAME_PREFIX.' Mutter neu', 'type' => 'KStV', 'phone' => '0228 99', 'email' => 'mutter@example.org'],
            $this->persistence->connection()->fetchAssociative('SELECT name, type, phone, email FROM organizations_organization WHERE import_source = ? AND import_key = ?', [self::SOURCE, 'MUTTER']),
            'The fields the file leaves out keep their values, the one corrected by hand too.',
        );
    }

    public function testABrokenFileIsRefusedWithThePlaceAndWhy(): void
    {
        $broken = self::file([['key' => 'mutter', 'name' => self::NAME_PREFIX, 'city' => 'Bonn', 'colours' => ['stripes' => ['Grün']]]]);

        foreach (['v1/organizations.import.preview', 'v1/organizations.import.apply'] as $operation) {
            $response = $this->upload($operation, $broken);

            self::assertSame(422, $response->status);
            $problem = self::body($response, 422);
            self::assertSame(17, $problem['code'] ?? null);
            self::assertSame('/file/organizations/0/colours/stripes', self::list(self::list($problem['errors'] ?? null)[0] ?? null)['pointer'] ?? null);
        }
        self::assertSame(18, self::body($this->upload('v1/organizations.import.preview', self::file([['key' => 'a', 'name' => 'A', 'city' => 'B'], ['key' => 'A', 'name' => 'A', 'city' => 'B']])), 422)['code'] ?? null);
        self::assertSame(12, self::body($this->upload('v1/organizations.import.preview', 'kein JSON'), 422)['code'] ?? null);
    }

    public function testAnUploadNeedsTheFile(): void
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'multipart/form-data; boundary=kcms', 'cookie' => '__Host-kcms-session='.$this->token];
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/v1/organizations.import.preview', $headers, remoteAddress: '192.0.2.10', formFields: ['meta' => '{}']));

        ApiSpecification::bundled()->assertResponseMatches('v1/organizations.import.preview', $response);
        self::assertSame(400, $response->status);
    }

    public function testImportingNeedsThePermissionToManage(): void
    {
        $facade = $this->facade([OrganizationsPermission::View, OrganizationsPermission::Contacts]);

        self::assertInstanceOf(PreviewImportDenied::class, $facade->previewImport(self::file()));
        self::assertInstanceOf(ApplyImportDenied::class, $facade->applyImport(self::file()));
        self::assertSame(0, $this->rows('SELECT COUNT(*) FROM organizations_organization WHERE import_source = ?', [self::SOURCE]));
    }

    /**
     * A file of the test's source with the entries, or with a mother and
     * a daughter, the daughter naming an organization it merged into that
     * no organization is, and an entry for the organization added by hand.
     *
     * @param null|list<array<string, mixed>> $entries
     */
    private static function file(?array $entries = null): string
    {
        return json_encode([
            'format' => 'kcms.organizations',
            'version' => 1,
            'source' => self::SOURCE,
            'organizations' => $entries ?? [
                ['key' => 'mutter', 'name' => self::NAME_PREFIX.' Mutter', 'type' => 'KStV', 'city' => 'Bonn', 'colours' => ['stripes' => ['Grün', self::COLOUR_PREFIX.' Mint']]],
                ['key' => 'tochter', 'name' => self::NAME_PREFIX.' Tochter', 'city' => 'Köln', 'mother' => 'mutter', 'status' => 'merged', 'mergedInto' => 'weg'],
                ['key' => 'eigene', 'name' => self::NAME_PREFIX.' Eigene', 'type' => 'KStV', 'city' => 'bonn'],
            ],
        ], JSON_THROW_ON_ERROR);
    }

    /** The own Verbindung, added by hand with a phone number and a Wahlspruch. */
    private function handMade(): void
    {
        $this->persistence->connection()->executeStatement(
            'INSERT INTO organizations_organization (id, slug, name, city, phone, motto, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [self::HAND_MADE, 'testimport-eigene', strtoupper(self::NAME_PREFIX).' EIGENE', 'Bonn', '0228 1', 'Treu', 'active'],
        );
    }

    private function upload(string $operation, string $bytes, ?string $token = ''): Response
    {
        if (!is_dir($this->dataDirectory)) {
            mkdir($this->dataDirectory, 0o700, true);
        }
        $path = $this->dataDirectory.'/upload.json';
        file_put_contents($path, $bytes);
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'multipart/form-data; boundary=kcms'];
        $token = '' === $token ? $this->token : $token;
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/'.$operation,
            $headers,
            remoteAddress: '192.0.2.10',
            formFields: ['meta' => '{}'],
            formFiles: ['file' => new FormFile('verzeichnis.json', $path, strlen($bytes))],
        ));
        ApiSpecification::bundled()->assertResponseMatches($operation, $response);

        return $response;
    }

    /**
     * @param list<string> $parameters
     */
    private function rows(string $sql, array $parameters): int
    {
        $count = $this->persistence->connection()->fetchOne($sql, $parameters);
        self::assertTrue(is_int($count) || is_string($count));

        return (int) $count;
    }

    /**
     * The facade for a user who holds only the permissions.
     *
     * @param list<OrganizationsPermission> $permissions
     */
    private function facade(array $permissions): OrganizationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-organizations'), array_map(static fn (OrganizationsPermission $permission): string => $permission->permissionName(), $permissions)));

        return new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), new StubReferences());
    }

    /**
     * The test's organizations, those of its source and the one added by
     * hand, without their references first, then its colours.
     */
    private function removeTestRows(): void
    {
        $connection = $this->persistence->connection();
        $test = 'import_source = ? OR id = ? OR name LIKE ?';
        $parameters = [self::SOURCE, self::HAND_MADE, self::NAME_PREFIX.'%'];
        $connection->executeStatement('UPDATE organizations_organization SET mother_id = NULL, merged_into_id = NULL WHERE '.$test, $parameters);
        $connection->executeStatement('DELETE FROM organizations_organization WHERE '.$test, $parameters);
        $connection->executeStatement('DELETE FROM organizations_colour WHERE name LIKE ?', [self::COLOUR_PREFIX.'%']);
    }

    /**
     * @param array<string, mixed> $body
     */
    private function call(string $operation, array $body): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'application/json'];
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
    private static function body(Response $response, int $status = 200): array
    {
        self::assertSame($status, $response->status, $response->body);

        return self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR));
    }

    /**
     * @return array<mixed>
     */
    private static function list(mixed $value): array
    {
        return is_array($value) ? $value : [];
    }
}
