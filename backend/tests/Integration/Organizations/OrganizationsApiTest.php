<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Organizations;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Organizations\Domain\Extensions\RefersToFailure;
use Kcms\Features\Organizations\Domain\PublicApi\ColourInput;
use Kcms\Features\Organizations\Domain\PublicApi\ContactDetailsView;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationDenied;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\DeleteOrganizationUnavailable;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationInput;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationLinkView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationRefused;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationView;
use Kcms\Features\Organizations\Domain\PublicApi\PaletteView;
use Kcms\Features\Organizations\Domain\PublicApi\SaveColourDenied;
use Kcms\Features\Organizations\Domain\PublicApi\SaveOrganizationDenied;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Organizations\Fakes\StubReferences;
use PHPUnit\Framework\Attributes\DataProvider;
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

    /** The names of the organizations the test saves through the API all start with this. */
    private const string NAME_PREFIX = 'Testkorporation';

    /** The names of the colours the test saves through the API all start with this. */
    private const string COLOUR_PREFIX = 'Testfarbe';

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

    public function testThePageNeedsASession(): void
    {
        self::assertSame(401, $this->call('v1/organizations.get', ['slug' => 'test-organization-1'])->status);
    }

    public function testThePageShowsEverythingWithTheContactDetailsToWhoMaySeeThem(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active', ['type' => 'KStV']);
        $this->organization(2, 'Askania-Burgundia', 'Bonn', 'active', [
            'type' => 'KStV',
            'abbreviation' => 'Ask-Bg',
            'umbrella' => 'KV',
            'umbrella_number' => '87',
            'mother_id' => self::ID_PREFIX.'000000000001',
            'address_extra' => 'c/o Haus Askania',
            'street' => 'Musterstraße 12',
            'postal_code' => '53113',
            'locality' => 'Bonn',
            'phone' => '0228 123456',
            'email' => 'senior@askania.example',
            'website' => 'https://askania.example',
            'founded_year' => '1853',
            'founded_month' => '12',
            'founded_day' => '6',
            'motto' => 'In necessariis unitas',
            'colour_verse' => "Grün und Schwarz\nauf weißem Grund",
            'ground_id' => self::WHITE,
            'percussion_top_id' => self::SILVER,
            'percussion_bottom_id' => self::SILVER,
        ]);
        $this->stripes(2, [self::GREEN, self::BLACK]);
        $this->organization(3, 'Hasso-Borussia', 'Marburg', 'active', ['type' => 'KStV', 'mother_id' => self::ID_PREFIX.'000000000002']);
        $this->organization(4, 'Guestphalia', 'Bonn', 'merged', ['merged_into_id' => self::ID_PREFIX.'000000000002', 'founded_year' => '1901']);

        $response = $this->call('v1/organizations.get', ['slug' => 'test-organization-2'], $this->token);

        self::assertSame(200, $response->status);
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);
        $page = self::list(self::list($body)['organization'] ?? null);
        self::assertSame(
            ['Askania-Burgundia', 'Ask-Bg', 'KV', '87', ['year' => 1853, 'month' => 12, 'day' => 6], 'https://askania.example', 'In necessariis unitas', "Grün und Schwarz\nauf weißem Grund", null, null],
            [$page['name'] ?? null, $page['abbreviation'] ?? null, $page['umbrella'] ?? null, $page['umbrellaNumber'] ?? null, $page['founded'] ?? null, $page['website'] ?? null, $page['motto'] ?? null, $page['colourVerse'] ?? null, $page['anthem'] ?? null, $page['foxVerse'] ?? null],
        );
        self::assertSame([self::GREEN, self::BLACK], array_column(self::list(self::list($page['colours'] ?? null)['stripes'] ?? null), 'id'));
        self::assertSame(['id' => self::ID_PREFIX.'000000000001', 'slug' => 'test-organization-1', 'type' => 'KStV', 'name' => 'Rheno-Palatia', 'city' => 'Köln'], $page['mother'] ?? null);
        self::assertArrayHasKey('mergedInto', $page);
        self::assertNull($page['mergedInto']);
        self::assertSame(['Hasso-Borussia'], array_column(self::list($page['daughters'] ?? null), 'name'));
        self::assertSame(['Guestphalia'], array_column(self::list($page['mergedFrom'] ?? null), 'name'));
        self::assertSame([
            'addressExtra' => 'c/o Haus Askania',
            'street' => 'Musterstraße 12',
            'postalCode' => '53113',
            'locality' => 'Bonn',
            'phone' => '0228 123456',
            'email' => 'senior@askania.example',
        ], $page['contact'] ?? null, 'The administrator holds organizations.contacts.');

        $merged = $this->facade([OrganizationsPermission::View, OrganizationsPermission::Contacts])->organization('test-organization-4');
        self::assertInstanceOf(OrganizationView::class, $merged);
        self::assertSame(['Askania-Burgundia', 1901, null, null], [$merged->mergedInto?->name, $merged->founded?->year, $merged->founded?->month, $merged->founded?->day]);
        self::assertSame([[], []], [$merged->daughters, $merged->mergedFrom]);
        self::assertNotNull($merged->contact, 'organizations.contacts shows the contact details, even when none are stored.');

        $viewed = $this->facade([OrganizationsPermission::View])->organization('test-organization-2');
        self::assertInstanceOf(OrganizationView::class, $viewed);
        self::assertNull($viewed->contact, 'organizations.view alone shows no contact details.');
        self::assertSame(['Hasso-Borussia'], array_map(static fn (OrganizationLinkView $daughter): string => $daughter->name, $viewed->daughters));
    }

    public function testAnUnknownSlugIsRefused(): void
    {
        $response = $this->call('v1/organizations.get', ['slug' => 'test-organization-unknown'], $this->token);

        self::assertSame(422, $response->status);
        self::assertSame(1, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null);
        self::assertSame(OrganizationRefused::UnknownOrganization, $this->facade([OrganizationsPermission::View])->organization('test-organization-unknown'));
    }

    public function testSavingCreatesAnOrganizationWhoseSlugStaysOnLaterChanges(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active', ['type' => 'KStV']);
        $created = $this->save(null, [
            'name' => '  Testkorporation Askania-Burgundia ',
            'abbreviation' => 'Ask-Bg',
            'type' => 'KStV',
            'umbrella' => 'KV',
            'umbrellaNumber' => '87',
            'city' => 'Bonn',
            'street' => 'Musterstraße 12',
            'email' => 'senior@askania.example',
            'founded' => ['year' => 1853, 'month' => 12, 'day' => 6],
            'colourVerse' => "Grün und Schwarz\r\nauf weißem Grund\n",
            'motherId' => self::ID_PREFIX.'000000000001',
            'colours' => ['stripes' => [self::GREEN, self::BLACK], 'groundId' => self::WHITE, 'percussionTopId' => self::SILVER, 'percussionBottomId' => self::SILVER],
        ]);

        self::assertSame(200, $created->status);
        $organization = self::organizationOf($created);
        $id = $organization['id'] ?? null;
        self::assertIsString($id);
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $id);
        self::assertSame(
            ['testkorporation-askania-burgundia-bonn', 'Testkorporation Askania-Burgundia', 'Ask-Bg', 'KV', '87', ['year' => 1853, 'month' => 12, 'day' => 6], "Grün und Schwarz\nauf weißem Grund", 'Rheno-Palatia'],
            [$organization['slug'] ?? null, $organization['name'] ?? null, $organization['abbreviation'] ?? null, $organization['umbrella'] ?? null, $organization['umbrellaNumber'] ?? null, $organization['founded'] ?? null, $organization['colourVerse'] ?? null, self::list($organization['mother'] ?? null)['name'] ?? null],
            'Texts are trimmed; lyrics keep their line breaks.',
        );
        $colours = self::list($organization['colours'] ?? null);
        self::assertSame([[self::GREEN, self::BLACK], self::WHITE, self::SILVER, self::SILVER], [array_column(self::list($colours['stripes'] ?? null), 'id'), self::list($colours['ground'] ?? null)['id'] ?? null, self::list($colours['percussionTop'] ?? null)['id'] ?? null, self::list($colours['percussionBottom'] ?? null)['id'] ?? null]);
        self::assertSame(['Musterstraße 12', 'senior@askania.example', null], [self::list($organization['contact'] ?? null)['street'] ?? null, self::list($organization['contact'] ?? null)['email'] ?? null, self::list($organization['contact'] ?? null)['phone'] ?? null]);

        $changed = self::organizationOf($this->save($id, ['name' => 'Testkorporation Askania', 'city' => 'Bonn', 'abbreviation' => '  ', 'status' => 'suspended']));

        self::assertSame(
            [$id, 'testkorporation-askania-burgundia-bonn', 'Testkorporation Askania', null, 'suspended', null, null, null],
            [$changed['id'] ?? null, $changed['slug'] ?? null, $changed['name'] ?? null, $changed['abbreviation'] ?? null, $changed['status'] ?? null, $changed['colours'] ?? null, $changed['founded'] ?? null, $changed['mother'] ?? null],
            'The slug stays, and every other field is replaced: blank texts, colours, and the mother are cleared; the schema requires each.',
        );
    }

    public function testATakenSlugGetsANumber(): void
    {
        $first = self::organizationOf($this->save(null, ['name' => 'Testkorporation Zollern', 'city' => 'Tübingen']));
        $second = self::organizationOf($this->save(null, ['name' => 'Testkorporation Zollern', 'city' => 'Tübingen']));
        $third = self::organizationOf($this->save(null, ['name' => 'Testkorporation Zollern', 'city' => 'Tübingen']));

        self::assertSame(
            ['testkorporation-zollern-tuebingen', 'testkorporation-zollern-tuebingen-2', 'testkorporation-zollern-tuebingen-3'],
            [$first['slug'] ?? null, $second['slug'] ?? null, $third['slug'] ?? null],
        );
    }

    public function testABlankNameIsABadRequest(): void
    {
        self::assertSame(400, $this->save(null, ['name' => '   ', 'city' => 'Bonn'])->status);
        self::assertSame(400, $this->save(null, ['name' => 'Testkorporation Zollern', 'city' => ''])->status);
    }

    /**
     * @param array<string, mixed> $fields
     */
    #[DataProvider('refusedSaves')]
    public function testSavingRefusesWhatTheRegisterCannotHold(array $fields, int $code): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');
        $this->organization(2, 'Hasso-Borussia', 'Marburg', 'active', ['mother_id' => self::ID_PREFIX.'000000000001']);

        $response = $this->save(self::ID_PREFIX.'000000000001', $fields + ['name' => 'Rheno-Palatia', 'city' => 'Köln']);

        self::assertSame(422, $response->status);
        self::assertSame($code, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, int}>
     */
    public static function refusedSaves(): iterable
    {
        $nextYear = (int) new SystemClock()->now()->format('Y') + 1;

        yield 'an unknown mother' => [['motherId' => self::ID_PREFIX.'000000000099'], 1];

        yield 'an unknown organization merged into' => [['status' => 'merged', 'mergedIntoId' => self::ID_PREFIX.'000000000099'], 1];

        yield 'an unknown colour' => [['colours' => ['stripes' => [self::GREEN, self::ID_PREFIX.'000000000099'], 'groundId' => null, 'percussionTopId' => null, 'percussionBottomId' => null]], 2];

        yield 'one stripe' => [['colours' => ['stripes' => [self::GREEN], 'groundId' => null, 'percussionTopId' => null, 'percussionBottomId' => null]], 3];

        yield 'five stripes' => [['colours' => ['stripes' => [self::GREEN, self::BLACK, self::WHITE, self::GOLD, self::SILVER], 'groundId' => null, 'percussionTopId' => null, 'percussionBottomId' => null]], 3];

        yield 'a Perkussion only at the top' => [['colours' => ['stripes' => [self::GREEN, self::BLACK], 'groundId' => null, 'percussionTopId' => self::SILVER, 'percussionBottomId' => null]], 3];

        yield 'a day without a month' => [['founded' => ['year' => 1853, 'month' => null, 'day' => 6]], 4];

        yield 'the 30th of February' => [['founded' => ['year' => 1853, 'month' => 2, 'day' => 30]], 4];

        yield 'a 13th month' => [['founded' => ['year' => 1853, 'month' => 13, 'day' => null]], 4];

        yield 'a year before 1000' => [['founded' => ['year' => 999, 'month' => null, 'day' => null]], 4];

        yield 'a year to come' => [['founded' => ['year' => $nextYear, 'month' => null, 'day' => null]], 4];

        yield 'itself as its mother' => [['motherId' => self::ID_PREFIX.'000000000001'], 5];

        yield 'its daughter as its mother' => [['motherId' => self::ID_PREFIX.'000000000002'], 5];

        yield 'merged into another while active' => [['mergedIntoId' => self::ID_PREFIX.'000000000002'], 6];

        yield 'merged into itself' => [['status' => 'merged', 'mergedIntoId' => self::ID_PREFIX.'000000000001'], 6];
    }

    public function testSavingAnUnknownOrganizationIsRefused(): void
    {
        $response = $this->save(self::ID_PREFIX.'000000000099', ['name' => 'Testkorporation Zollern', 'city' => 'Tübingen']);

        self::assertSame([422, 1], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);
    }

    public function testAMergedOrganizationNamesTheOneItMergedInto(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');

        $merged = self::organizationOf($this->save(null, ['name' => 'Testkorporation Guestphalia', 'city' => 'Bonn', 'status' => 'merged', 'mergedIntoId' => self::ID_PREFIX.'000000000001']));

        self::assertSame(['merged', 'Rheno-Palatia'], [$merged['status'] ?? null, self::list($merged['mergedInto'] ?? null)['name'] ?? null]);
    }

    public function testChangingNeedsThePermissionToManage(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');
        $facade = $this->facade([OrganizationsPermission::View, OrganizationsPermission::Contacts]);

        self::assertInstanceOf(SaveOrganizationDenied::class, $facade->save(null, new OrganizationInput('Testkorporation Zollern', null, null, null, null, 'Tübingen', new ContactDetailsView(null, null, null, null, null, null), null, null, null, null, null, null, 'active', null, null, null)));
        self::assertInstanceOf(DeleteOrganizationDenied::class, $facade->delete(self::ID_PREFIX.'000000000001'));
        self::assertSame(1, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_organization WHERE id = ?', [self::ID_PREFIX.'000000000001']));
    }

    public function testDeletingRemovesTheOrganizationWithItsStripes(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');
        $this->stripes(1, [self::BLACK, self::WHITE]);

        $response = $this->call('v1/organizations.delete', ['id' => self::ID_PREFIX.'000000000001'], $this->token);

        self::assertSame([200, '{}'], [$response->status, $response->body]);
        self::assertSame(422, $this->call('v1/organizations.get', ['slug' => 'test-organization-1'], $this->token)->status);
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_stripe WHERE organization_id = ?', [self::ID_PREFIX.'000000000001']));
    }

    public function testAnOrganizationOthersReferToCannotBeDeleted(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');
        $this->organization(2, 'Hasso-Borussia', 'Marburg', 'active', ['mother_id' => self::ID_PREFIX.'000000000001']);
        $this->organization(3, 'Askania', 'Bonn', 'active');
        $this->organization(4, 'Guestphalia', 'Bonn', 'merged', ['merged_into_id' => self::ID_PREFIX.'000000000003']);

        foreach (['000000000001', '000000000003'] as $number) {
            $response = $this->call('v1/organizations.delete', ['id' => self::ID_PREFIX.$number], $this->token);
            self::assertSame([422, 7], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null], $number);
        }
        self::assertSame(200, $this->call('v1/organizations.delete', ['id' => self::ID_PREFIX.'000000000002'], $this->token)->status, 'A daughter refers to its mother, not the other way.');
    }

    public function testAnOrganizationStaysWhileAnotherFeatureRefersToItOrCannotTell(): void
    {
        $this->organization(1, 'Rheno-Palatia', 'Köln', 'active');
        $id = self::ID_PREFIX.'000000000001';
        $manage = [OrganizationsPermission::Manage];

        self::assertSame(DeleteOrganizationRefused::StillReferenced, $this->facade($manage, new StubReferences(true))->delete($id));
        self::assertSame(DeleteOrganizationUnavailable::ReferencesUnavailable, $this->facade($manage, new StubReferences(RefersToFailure::Failed))->delete($id));
        self::assertSame(1, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_organization WHERE id = ?', [$id]));
        self::assertNull($this->facade($manage)->delete($id));
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_organization WHERE id = ?', [$id]));
    }

    public function testDeletingAnUnknownOrganizationIsRefused(): void
    {
        $response = $this->call('v1/organizations.delete', ['id' => self::ID_PREFIX.'000000000099'], $this->token);

        self::assertSame([422, 1], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);
    }

    public function testThePaletteNeedsASession(): void
    {
        self::assertSame(401, $this->call('v1/organizations.colours.list', [])->status);
    }

    public function testThePaletteListsEveryColourWithItsAliasesAndHowManyUseIt(): void
    {
        $before = $this->usage();
        $this->organization(1, 'Zollern', 'Tübingen', 'active', ['ground_id' => self::GREEN]);
        $this->stripes(1, [self::BLACK, self::WHITE]);
        $this->organization(2, 'Askania', 'Bonn', 'active', ['percussion_top_id' => self::SILVER, 'percussion_bottom_id' => self::SILVER]);
        $this->stripes(2, [self::WHITE, self::GREEN, self::WHITE]);

        $colours = self::entries($this->call('v1/organizations.colours.list', [], $this->token), 'colours');
        $after = $this->usage();

        $white = array_values(array_filter($colours, static fn (array $colour): bool => self::WHITE === ($colour['id'] ?? null)));
        self::assertSame([['id' => self::WHITE, 'name' => 'Weiß', 'aliases' => ['weiss'], 'adjective' => 'weiß', 'invariable' => false, 'drawing' => '#FFFFFF', 'usage' => $after[self::WHITE] ?? 0]], $white);
        self::assertSame(
            [2, 1, 2, 1, 0],
            [($after[self::WHITE] ?? 0) - ($before[self::WHITE] ?? 0), ($after[self::BLACK] ?? 0) - ($before[self::BLACK] ?? 0), ($after[self::GREEN] ?? 0) - ($before[self::GREEN] ?? 0), ($after[self::SILVER] ?? 0) - ($before[self::SILVER] ?? 0), ($after[self::GOLD] ?? 0) - ($before[self::GOLD] ?? 0)],
            'An organization counts once for a colour, whether as a stripe, several stripes, Grund, or Perkussion.',
        );
        $names = array_column($colours, 'name');
        self::assertLessThan(array_search('Weiß', $names, true), array_search('Blau', $names, true), 'The colours are listed by name.');
    }

    public function testSavingCreatesAndChangesAColourWithItsAliases(): void
    {
        $created = self::colourOf($this->saveColour(null, ['name' => '  Testfarbe Mint ', 'aliases' => ['minze', ' Mint ', '', 'MINT', 'mintgruen'], 'adjective' => ' mintgrün ', 'drawing' => '#98ff98']));

        $id = $created['id'] ?? null;
        self::assertIsString($id);
        self::assertSame(
            ['Testfarbe Mint', ['Mint', 'mintgruen', 'minze'], 'mintgrün', false, '#98FF98', 0],
            [$created['name'] ?? null, $created['aliases'] ?? null, $created['adjective'] ?? null, $created['invariable'] ?? null, $created['drawing'] ?? null, $created['usage'] ?? null],
            'Texts are trimmed, empty and repeated aliases go, and the drawing colour is saved in capitals.',
        );

        $changed = self::colourOf($this->saveColour($id, ['name' => 'Testfarbe Mintgrün', 'aliases' => ['Testfarbe Mint'], 'adjective' => 'mint', 'invariable' => true, 'drawing' => ' ']));

        self::assertSame(
            [$id, 'Testfarbe Mintgrün', ['Testfarbe Mint'], 'mint', true, null],
            [$changed['id'] ?? null, $changed['name'] ?? null, $changed['aliases'] ?? null, $changed['adjective'] ?? null, $changed['invariable'] ?? null, $changed['drawing'] ?? null],
            'Every field and the aliases are replaced; the old name may become an alias, and an empty drawing colour is none.',
        );
        self::assertSame(1, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_colour_alias WHERE colour_id = ?', [$id]));
    }

    /**
     * @param array<string, mixed> $fields
     */
    #[DataProvider('refusedColours')]
    public function testSavingRefusesSpellingsThatMeanAnotherColour(array $fields, int $code): void
    {
        $response = $this->saveColour(null, $fields + ['name' => 'Testfarbe Mint']);

        self::assertSame([422, $code], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);
    }

    /**
     * @return iterable<string, array{array<string, mixed>, int}>
     */
    public static function refusedColours(): iterable
    {
        yield 'the name of another colour' => [['name' => 'grün'], 8];

        yield 'the alias of another colour as the name' => [['name' => 'WEISS'], 8];

        yield 'the name of another colour as an alias' => [['aliases' => ['Silber']], 9];

        yield 'the alias of another colour as an alias' => [['aliases' => ['Gruen']], 9];

        yield 'its own name as an alias' => [['aliases' => ['testfarbe mint']], 9];

        yield 'a drawing colour of five digits' => [['drawing' => '#98FF9'], 10];

        yield 'a drawing colour by name' => [['drawing' => 'mint'], 10];
    }

    public function testChangingAnUnknownColourIsRefused(): void
    {
        $response = $this->saveColour(self::ID_PREFIX.'000000000099', ['name' => 'Testfarbe Mint']);

        self::assertSame([422, 2], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);
    }

    public function testAColourInUseCannotBeDeleted(): void
    {
        $id = self::colourOf($this->saveColour(null, ['name' => 'Testfarbe Mint', 'aliases' => ['minze']]))['id'] ?? null;
        self::assertIsString($id);
        $this->organization(1, 'Zollern', 'Tübingen', 'active');
        $this->stripes(1, [$id, self::WHITE]);

        $refused = $this->call('v1/organizations.colours.delete', ['id' => $id], $this->token);

        self::assertSame([422, 11], [$refused->status, self::list(json_decode($refused->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);

        $this->persistence->connection()->executeStatement('DELETE FROM organizations_organization WHERE id = ?', [self::ID_PREFIX.'000000000001']);
        $deleted = $this->call('v1/organizations.colours.delete', ['id' => $id], $this->token);

        self::assertSame([200, '{}'], [$deleted->status, $deleted->body]);
        self::assertSame([0, 0], [
            $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_colour WHERE id = ?', [$id]),
            $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_colour_alias WHERE colour_id = ?', [$id]),
        ], 'The aliases go with their colour.');
    }

    public function testDeletingAnUnknownColourIsRefused(): void
    {
        $response = $this->call('v1/organizations.colours.delete', ['id' => self::ID_PREFIX.'000000000099'], $this->token);

        self::assertSame([422, 2], [$response->status, self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['code'] ?? null]);
    }

    public function testChangingThePaletteNeedsThePermissionToManage(): void
    {
        $facade = $this->facade([OrganizationsPermission::View, OrganizationsPermission::Contacts]);

        self::assertInstanceOf(PaletteView::class, $facade->colours());
        self::assertInstanceOf(SaveColourDenied::class, $facade->saveColour(null, new ColourInput('Testfarbe Mint', [], 'mint', false, null)));
        self::assertInstanceOf(DeleteColourDenied::class, $facade->deleteColour(self::WHITE));
        self::assertSame(1, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_colour WHERE id = ?', [self::WHITE]));
        self::assertSame(0, $this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM organizations_colour WHERE name LIKE ?', [self::COLOUR_PREFIX.'%']));
    }

    /**
     * Saves the colour through the API, by default with the adjective
     * mint, no aliases, and no drawing colour.
     *
     * @param array<string, mixed> $fields
     */
    private function saveColour(?string $id, array $fields): Response
    {
        return $this->call('v1/organizations.colours.save', ['id' => $id] + $fields + ['aliases' => [], 'adjective' => 'mint', 'invariable' => false, 'drawing' => null], $this->token);
    }

    /**
     * @return array<mixed>
     */
    private static function colourOf(Response $response): array
    {
        self::assertSame(200, $response->status, $response->body);

        return self::list(self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['colour'] ?? null);
    }

    /**
     * How many organizations use each colour, by ID, as the palette lists
     * it.
     *
     * @return array<string, int>
     */
    private function usage(): array
    {
        $palette = $this->facade([OrganizationsPermission::View])->colours();
        self::assertInstanceOf(PaletteView::class, $palette);
        $usage = [];
        foreach ($palette->colours as $colour) {
            $usage[$colour->id] = $colour->usage;
        }

        return $usage;
    }

    /**
     * Saves the organization through the API with every field the
     * fields leave out empty, as an active organization without colours.
     *
     * @param array<string, mixed> $fields
     */
    private function save(?string $id, array $fields): Response
    {
        $organization = $fields + array_fill_keys(['abbreviation', 'type', 'umbrella', 'umbrellaNumber', 'addressExtra', 'street', 'postalCode', 'locality', 'phone', 'email', 'website', 'founded', 'motto', 'colourVerse', 'anthem', 'foxVerse', 'motherId', 'mergedIntoId', 'colours'], null) + ['status' => 'active'];

        return $this->call('v1/organizations.save', ['id' => $id, 'organization' => $organization], $this->token);
    }

    /**
     * @return array<mixed>
     */
    private static function organizationOf(Response $response): array
    {
        self::assertSame(200, $response->status, $response->body);

        return self::list(self::list(json_decode($response->body, true, flags: JSON_THROW_ON_ERROR))['organization'] ?? null);
    }

    /**
     * The facade for a user who holds only the permissions.
     *
     * @param list<OrganizationsPermission> $permissions
     */
    private function facade(array $permissions, StubReferences $references = new StubReferences()): OrganizationsFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-organizations'), array_map(static fn (OrganizationsPermission $permission): string => $permission->permissionName(), $permissions)));

        return new OrganizationsFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $references);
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

    /**
     * Stripes go with their organization. The references between them go
     * first, as they keep an organization from being deleted. Those saved
     * through the API are told by their names, as are the colours, which
     * go last, with their aliases.
     */
    private function removeTestOrganizations(): void
    {
        $connection = $this->persistence->connection();
        $test = 'id LIKE ? OR name LIKE ?';
        $parameters = [self::ID_PREFIX.'%', self::NAME_PREFIX.'%'];
        $connection->executeStatement('UPDATE organizations_organization SET mother_id = NULL, merged_into_id = NULL WHERE '.$test, $parameters);
        $connection->executeStatement('DELETE FROM organizations_organization WHERE '.$test, $parameters);
        $connection->executeStatement('DELETE FROM organizations_colour WHERE name LIKE ?', [self::COLOUR_PREFIX.'%']);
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
