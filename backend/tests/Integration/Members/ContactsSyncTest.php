<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Members;

use Kcms\App\Composition\Kernel;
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
use Kcms\Features\Members\Domain\PublicApi\AddressView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MemberProfile;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * Contacts sync (ADR 046) through the kernel with the devices of real
 * accounts. The request bodies are modelled on what iOS, macOS, and DAVx5
 * are known to ask for; they are written by hand, not captured.
 *
 * Ben has the permission through the status of his own member.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContactsSyncTest extends DatabaseTestCase
{
    private const string BOOK = '/dav/books/members/';

    /** Modelled on the first request of iOS and macOS. */
    private const string APPLE_PRINCIPAL = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:current-user-principal/><A:principal-URL/><A:resourcetype/></A:prop></A:propfind>';

    /** Modelled on the second request of iOS and macOS, sent to the principal. */
    private const string APPLE_HOME = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><B:addressbook-home-set xmlns:B="urn:ietf:params:xml:ns:carddav"/><B:directory-gateway xmlns:B="urn:ietf:params:xml:ns:carddav"/><A:displayname/><C:email-address-set xmlns:C="http://calendarserver.org/ns/"/><A:principal-collection-set/><A:principal-URL/><A:resource-id/><A:supported-report-set/></A:prop></A:propfind>';

    /** Modelled on the request with which macOS lists the address books. */
    private const string APPLE_BOOKS = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:add-member/><C:bulk-requests xmlns:C="http://me.com/_namespace/"/><A:current-user-privilege-set/><A:displayname/><B:max-image-size xmlns:B="urn:ietf:params:xml:ns:carddav"/><B:max-resource-size xmlns:B="urn:ietf:params:xml:ns:carddav"/><A:owner/><A:quota-available-bytes/><A:resource-id/><A:resourcetype/><A:supported-report-set/><A:sync-token/><D:getctag xmlns:D="http://calendarserver.org/ns/"/></A:prop></A:propfind>';

    /** Modelled on the listing of iOS and macOS. */
    private const string APPLE_LISTING = '<?xml version="1.0" encoding="UTF-8"?><A:propfind xmlns:A="DAV:"><A:prop><A:getetag/><A:resourcetype/></A:prop></A:propfind>';

    /** Modelled on the discovery of DAVx5. */
    private const string DAVX5_DISCOVERY = '<?xml version=\'1.0\' encoding=\'UTF-8\' ?><propfind xmlns="DAV:" xmlns:CAL="urn:ietf:params:xml:ns:caldav" xmlns:CARD="urn:ietf:params:xml:ns:carddav"><prop><resourcetype /><displayname /><CARD:addressbook-description /><CARD:addressbook-home-set /><current-user-principal /></prop></propfind>';

    /** Modelled on the state request of DAVx5. */
    private const string DAVX5_STATE = '<?xml version=\'1.0\' encoding=\'UTF-8\' ?><propfind xmlns="DAV:" xmlns:CARD="urn:ietf:params:xml:ns:carddav"><prop><CARD:max-resource-size /><CARD:supported-address-data /><supported-report-set /><n0:getctag xmlns:n0="http://calendarserver.org/ns/" /><sync-token /></prop></propfind>';

    private string $dataDirectory;

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<string> */
    private array $memberIds = [];

    private string $benId;

    private string $benMemberId;

    private CreatedDevice $device;

    /** @var list<array<string, mixed>> the rows of the association, set aside so that no name is set */
    private array $association = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $connection = $this->persistence->connection();
        $this->association = $connection->fetchAllAssociative('SELECT * FROM association');
        $connection->executeStatement('DELETE FROM association');
        $this->dataDirectory = sys_get_temp_dir().'/kcms-contacts-sync-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));

        $benId = $this->administrator()->createUser('ben@verein.example', 'Ben');
        self::assertIsString($benId);
        $this->benId = $benId;
        $this->benMemberId = $this->member('Ben');
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$benId, $this->benMemberId]);
        $this->permitSync(true);
        $device = $this->access($benId, [])->createDevice('iPhone');
        self::assertInstanceOf(CreatedDevice::class, $device);
        $this->device = $device;
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $this->restoreAccessRows();
        foreach ($this->memberIds as $id) {
            $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$id]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$id]);
        }
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        $connection->executeStatement('DELETE FROM association');
        foreach ($this->association as $row) {
            $connection->insert('association', $row);
        }
        @unlink($this->dataDirectory.'/config/installation.php');
        @rmdir($this->dataDirectory.'/config');
        @rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testAnAppleDeviceFindsTheAddressBookAndLoadsTheCards(): void
    {
        $annaId = $this->member('Änne');
        $this->saveProfile($annaId, '+49 170 1', [new AddressView('Zuhause', 'Hinterhaus', 'Lange Straße', '1a', '48143', 'Münster', null, 'Deutschland', null, null)]);

        $root = $this->sync('PROPFIND', '/dav/', self::APPLE_PRINCIPAL, '0');
        self::assertSame('/dav/me/', self::text($root, '//d:current-user-principal/d:href'));
        $principal = $this->sync('PROPFIND', '/dav/me/', self::APPLE_HOME, '0');
        self::assertSame('/dav/books/', self::text($principal, '//card:addressbook-home-set/d:href'));
        $books = $this->sync('PROPFIND', '/dav/books/', self::APPLE_BOOKS, '1');
        self::assertSame([self::BOOK], self::texts($books, '//d:response[.//card:addressbook]/d:href'));
        self::assertSame(['read'], self::names($books, '//d:response[.//card:addressbook]//d:privilege/*'));

        $etags = $this->etags();
        self::assertArrayHasKey($this->path($annaId), $etags);
        self::assertArrayHasKey($this->path($this->benMemberId), $etags);

        $loaded = $this->sync('REPORT', self::BOOK, self::multiget([$this->path($annaId)]), '1');
        self::assertSame([$this->path($annaId)], self::texts($loaded, '//d:response/d:href'));
        self::assertSame($etags[$this->path($annaId)], self::text($loaded, '//d:getetag'));
        $card = self::text($loaded, '//card:address-data');
        self::assertStringContainsString("FN:Änne Kontakt\r\n", $card);
        self::assertStringContainsString("item1.ADR:;Hinterhaus;Lange Straße 1a;Münster;;48143;Deutschland\r\n", $card);
        self::assertStringContainsString("item1.X-ABLabel:Zuhause\r\n", $card);
    }

    public function testDavx5FindsTheAddressBookAndItsState(): void
    {
        $principal = $this->sync('PROPFIND', '/dav/', self::DAVX5_DISCOVERY, '0');
        self::assertSame('/dav/me/', self::text($principal, '//d:current-user-principal/d:href'));
        $home = $this->sync('PROPFIND', '/dav/me/', self::DAVX5_DISCOVERY, '0');
        self::assertSame('/dav/books/', self::text($home, '//card:addressbook-home-set/d:href'));
        $books = $this->sync('PROPFIND', '/dav/books/', self::DAVX5_DISCOVERY, '1');
        self::assertSame(['Mitglieder'], self::texts($books, '//d:response[.//card:addressbook]//d:displayname'));

        $state = $this->sync('PROPFIND', self::BOOK, self::DAVX5_STATE, '0');
        self::assertSame(['addressbook-multiget', 'addressbook-query'], self::names($state, '//d:report/*'));
        self::assertNotSame('', self::text($state, '//cs:getctag'));
        self::assertSame(['max-resource-size', 'sync-token'], self::names($state, '//d:propstat[contains(d:status, "404")]/d:prop/*'));
    }

    public function testAMultigetNamesCardsInEveryFormAndReportsMissingOnes(): void
    {
        $path = $this->path($this->benMemberId);
        $missing = [self::BOOK.'unknown.vcf', 'https://other.example'.$path, '/dav/books/others/x.vcf'];

        $response = $this->sync('REPORT', self::BOOK, self::multiget(['https://kcms.test'.$path, str_replace('-', '%2D', $path), ...$missing]));

        self::assertSame([$path], self::texts($response, '//d:response[d:propstat]/d:href'), 'The card is named twice, but sent once.');
        self::assertSame($missing, self::texts($response, '//d:response[contains(d:status, "404")]/d:href'));
    }

    public function testAQueryWithoutAFilterReturnsEveryCard(): void
    {
        foreach (['', '<C:filter/>'] as $filter) {
            $response = $this->sync('REPORT', self::BOOK, '<C:addressbook-query xmlns="DAV:" xmlns:C="urn:ietf:params:xml:ns:carddav"><prop><getetag/></prop>'.$filter.'</C:addressbook-query>');

            self::assertSame(array_keys($this->etags()), self::texts($response, '//d:response/d:href'));
            self::assertStringNotContainsString('BEGIN:VCARD', $response->body, 'The data was not asked for.');
        }
    }

    public function testACardIsDownloadedUnlessItIsKnown(): void
    {
        $path = $this->path($this->benMemberId);
        $etag = $this->etags()[$path];

        $card = $this->sync('GET', $path);
        self::assertSame([200, 'text/vcard; charset=utf-8', $etag], [$card->status, $card->header('Content-Type'), $card->header('ETag')]);
        self::assertStringStartsWith("BEGIN:VCARD\r\n", $card->body);
        self::assertSame((string) strlen($card->body), self::text($this->sync('PROPFIND', $path), '//d:getcontentlength'));

        $known = $this->sync('GET', $path, headers: ['if-none-match' => $etag]);
        self::assertSame([304, ''], [$known->status, $known->body]);
    }

    public function testAChangedPhoneNumberChangesOneCardAndTheBook(): void
    {
        $annaId = $this->member('Anna');
        $etags = $this->etags();
        $version = $this->version();
        self::assertSame($etags, $this->etags());
        self::assertSame($version, $this->version(), 'Nothing changed.');

        $this->saveProfile($annaId, '+49 170 2', []);

        self::assertSame([$this->path($annaId)], array_keys(array_diff_assoc($this->etags(), $etags)));
        self::assertNotSame($version, $this->version());
    }

    public function testAMemberWhoLeavesDisappears(): void
    {
        $annaId = $this->member('Anna');
        $etags = $this->etags();
        $version = $this->version();

        self::assertInstanceOf(MemberDetails::class, $this->members()->saveDates($annaId, new \DateTimeImmutable('-1 day')->format('Y-m-d'), null));

        self::assertSame([$this->path($annaId)], array_keys(array_diff_key($etags, $this->etags())));
        self::assertNotSame($version, $this->version());
        self::assertSame(404, $this->sync('GET', $this->path($annaId))->status);
    }

    public function testARevokedDeviceGetsAnEmptyAddressBook(): void
    {
        self::assertNotSame([], $this->etags());

        self::assertNull($this->access($this->benId, [])->revokeDevice($this->device->device->id));

        $this->assertEmptyAddressBook();
    }

    public function testABlockedAccountGetsAnEmptyAddressBook(): void
    {
        self::assertNull($this->administrator()->setBlocked($this->benId, true));

        $this->assertEmptyAddressBook();
    }

    public function testALostPermissionEmptiesTheAddressBookUntilItReturns(): void
    {
        $etags = $this->etags();

        $this->permitSync(false);
        $this->assertEmptyAddressBook();

        $this->permitSync(true);
        self::assertSame($etags, $this->etags());
    }

    public function testADatabaseFailureIsAnErrorAndNotAnEmptyAddressBook(): void
    {
        $connection = $this->persistence->connection();
        $path = $this->path($this->benMemberId);
        // Only the contacts read this column, so the login still works.
        $connection->executeStatement('ALTER TABLE members_member RENAME COLUMN mobile TO mobile_gone');

        try {
            $responses = [
                $this->sync('PROPFIND', '/dav/books/', self::APPLE_BOOKS),
                $this->sync('PROPFIND', self::BOOK, self::APPLE_LISTING),
                $this->sync('PROPFIND', self::BOOK, self::DAVX5_STATE, '0'),
                $this->sync('REPORT', self::BOOK, self::multiget([$path])),
                $this->sync('GET', $path),
            ];
        } finally {
            $connection->executeStatement('ALTER TABLE members_member RENAME COLUMN mobile_gone TO mobile');
        }

        foreach ($responses as $response) {
            self::assertSame(500, $response->status);
            self::assertStringNotContainsString('multistatus', $response->body);
            self::assertNotNull($response->header('DAV'), 'The device was logged in: the contacts failed.');
        }
    }

    public function testADeviceCannotWrite(): void
    {
        $path = $this->path($this->benMemberId);
        $etags = $this->etags();

        foreach (['PUT', 'DELETE', 'PROPPATCH', 'MOVE', 'POST'] as $method) {
            $response = $this->sync($method, $path, 'BEGIN:VCARD');

            self::assertSame(403, $response->status);
            self::assertStringContainsString('need-privileges', $response->body);
        }
        self::assertSame($etags, $this->etags());
    }

    private function assertEmptyAddressBook(): void
    {
        self::assertSame('/dav/me/', self::text($this->sync('PROPFIND', '/dav/', self::APPLE_PRINCIPAL, '0'), '//d:current-user-principal/d:href'));
        self::assertSame('/dav/books/', self::text($this->sync('PROPFIND', '/dav/me/', self::APPLE_HOME, '0'), '//card:addressbook-home-set/d:href'));
        self::assertSame([self::BOOK], self::texts($this->sync('PROPFIND', '/dav/books/', self::APPLE_BOOKS), '//d:response[.//card:addressbook]/d:href'));
        self::assertSame([], $this->etags());
        self::assertSame(404, $this->sync('GET', $this->path($this->benMemberId))->status);
    }

    /**
     * @return array<string, string> the entity tag of every card by its path
     */
    private function etags(): array
    {
        $listing = $this->sync('PROPFIND', self::BOOK, self::APPLE_LISTING);
        $hrefs = self::texts($listing, '//d:response/d:href');
        self::assertSame(self::BOOK, array_shift($hrefs));

        return array_combine($hrefs, self::texts($listing, '//d:getetag[text()]'));
    }

    private function version(): string
    {
        return self::text($this->sync('PROPFIND', self::BOOK, self::DAVX5_STATE, '0'), '//cs:getctag');
    }

    /**
     * @param array<string, string> $headers
     */
    private function sync(string $method, string $path, string $body = '', string $depth = '1', array $headers = []): Response
    {
        return $this->kernel()->respondToDav(new Request($method, $path, [
            'host' => 'kcms.test',
            'authorization' => 'Basic '.base64_encode('ben@verein.example:'.$this->device->password),
            'content-type' => 'text/xml; charset=utf-8',
            'depth' => $depth,
            ...$headers,
        ], $body));
    }

    /**
     * Modelled on the request with which iOS, macOS, and DAVx5 load cards.
     *
     * @param list<string> $hrefs
     */
    private static function multiget(array $hrefs): string
    {
        return '<?xml version="1.0" encoding="UTF-8"?><B:addressbook-multiget xmlns:B="urn:ietf:params:xml:ns:carddav"><A:prop xmlns:A="DAV:"><A:getetag/><B:address-data/></A:prop>'
            .implode('', array_map(static fn (string $href): string => '<A:href xmlns:A="DAV:">'.$href.'</A:href>', $hrefs))
            .'</B:addressbook-multiget>';
    }

    private static function text(Response $response, string $expression): string
    {
        $texts = self::texts($response, $expression);
        self::assertCount(1, $texts, $expression.' in '.$response->body);

        return $texts[0];
    }

    /**
     * @return list<string>
     */
    private static function texts(Response $response, string $expression): array
    {
        return array_map(static fn (\DOMNode $node): string => (string) $node->textContent, self::nodes($response, $expression));
    }

    /**
     * @return list<string> the sorted element names without their namespace
     */
    private static function names(Response $response, string $expression): array
    {
        $names = array_map(static fn (\DOMNode $node): string => (string) $node->localName, self::nodes($response, $expression));
        sort($names);

        return $names;
    }

    /**
     * @return list<\DOMNode>
     */
    private static function nodes(Response $response, string $expression): array
    {
        self::assertSame(207, $response->status, $response->body);
        $document = new \DOMDocument();
        self::assertTrue($document->loadXML($response->body));
        $xpath = new \DOMXPath($document);
        $xpath->registerNamespace('d', 'DAV:');
        $xpath->registerNamespace('card', 'urn:ietf:params:xml:ns:carddav');
        $xpath->registerNamespace('cs', 'http://calendarserver.org/ns/');
        $nodes = $xpath->query($expression);
        self::assertInstanceOf(\DOMNodeList::class, $nodes);

        return array_values(array_filter(iterator_to_array($nodes), static fn (mixed $node): bool => $node instanceof \DOMNode));
    }

    private function path(string $memberId): string
    {
        return self::BOOK.$memberId.'.vcf';
    }

    private function member(string $firstName): string
    {
        $member = $this->members()->saveMember(null, $firstName, 'Kontakt', $this->testStatus(), '2025-10-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->memberIds[] = $member->id;

        return $member->id;
    }

    /**
     * @param list<AddressView> $addresses
     */
    private function saveProfile(string $memberId, string $mobile, array $addresses): void
    {
        self::assertInstanceOf(MemberProfile::class, $this->members()->saveProfile($memberId, null, null, null, null, null, $mobile, null, $addresses));
    }

    private function permitSync(bool $permitted): void
    {
        $group = 'members.status:'.$this->testStatus();
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM access_group_permission WHERE group_ref = ?', [$group]);
        if ($permitted) {
            $connection->executeStatement('INSERT INTO access_group_permission (group_ref, permission) VALUES (?, ?)', [$group, 'members.contacts.sync']);
        }
    }

    private function members(): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.view', 'members.all.manage']));

        return new MembersFacade($this->persistence, $this->kernel()->clock(), $security, new NullLogger());
    }

    private function administrator(): AccessFacade
    {
        return $this->access('u-administrator', [AccessPermission::ManageUsers->value, AccessPermission::AdministerUsers->value]);
    }

    /**
     * @param list<string> $permissions
     */
    private function access(string $userId, array $permissions): AccessFacade
    {
        $kernel = $this->kernel();
        $mailer = $kernel->mailer();
        self::assertNotNull($mailer);
        $reference = UserReference::parse($userId);
        self::assertInstanceOf(UserReference::class, $reference);
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user($reference, $permissions));

        return new AccessFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, AccessPermission::cases(), []);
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
}
