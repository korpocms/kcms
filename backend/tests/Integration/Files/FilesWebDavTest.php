<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\App\Composition\Kernel;
use Kcms\App\Presentation\TransferLimit;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccessPermission;
use Kcms\Features\Access\Domain\PublicApi\CreatedDevice;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\App\Presentation\Fixtures\StubContentEntry;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Psr\Log\NullLogger;

/**
 * The Dateiablage as a drive (ADR 052) through the kernel with the device
 * of a real account. Ben gets his permissions and his access to folders
 * through the status of his own member.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesWebDavTest extends DatabaseTestCase
{
    private const string ROOT = '/dav/files/';

    private const string LISTING = '<propfind xmlns="DAV:"><prop><resourcetype/><displayname/><getcontentlength/><getcontenttype/><getlastmodified/><getetag/></prop></propfind>';

    private string $dataDirectory;

    private string $suffix;

    /** @var list<Kernel> */
    private array $kernels = [];

    /** @var list<string> */
    private array $nodes = [];

    private string $benId;

    private string $memberId;

    private CreatedDevice $device;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-files-dav-'.bin2hex(random_bytes(4));
        $this->suffix = '-'.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));

        $benId = $this->access('u-administrator', [AccessPermission::ManageUsers->value, AccessPermission::AdministerUsers->value])->createUser('ben@verein.example', 'Ben');
        self::assertIsString($benId);
        $this->benId = $benId;
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-admin'), ['members.view', 'members.all.manage']));
        $member = new MembersFacade($this->persistence, $this->kernel()->clock(), $security, new NullLogger())->saveMember(null, 'Ben', 'Laufwerk', $this->testStatus(), '2025-10-01');
        self::assertInstanceOf(MemberDetails::class, $member);
        $this->memberId = $member->id;
        $this->persistence->connection()->executeStatement('UPDATE members_member SET user_ref = ? WHERE id = ?', [$benId, $this->memberId]);
        $this->permit([FilesPermission::Mount->value]);
        $device = $this->access($benId, [])->createDevice('MacBook');
        self::assertInstanceOf(CreatedDevice::class, $device);
        $this->device = $device;
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach (array_reverse($this->nodes) as $id) {
            $connection->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
        }
        $this->restoreAccessRows();
        if (isset($this->memberId)) {
            $connection->executeStatement('DELETE FROM members_member_status WHERE member_id = ?', [$this->memberId]);
            $connection->executeStatement('DELETE FROM members_member WHERE id = ?', [$this->memberId]);
        }
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($this->dataDirectory, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($entries as $entry) {
            self::assertInstanceOf(\SplFileInfo::class, $entry);
            $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
        }
        rmdir($this->dataDirectory);
        parent::tearDown();
    }

    public function testWithoutThePermissionTheFilesAreForbidden(): void
    {
        $root = $this->root('Kasse', true);
        $this->file($root, 'plan.pdf', '%PDF-1.7');
        foreach ([[], [FilesPermission::Manage->value]] as $permissions) {
            $this->permit($permissions);

            self::assertSame(403, $this->send('PROPFIND', self::ROOT)->status);
            self::assertSame(403, $this->send('PROPFIND', self::ROOT.'Kasse'.$this->suffix)->status);
            self::assertSame(403, $this->send('GET', self::ROOT.'Kasse'.$this->suffix.'/plan.pdf')->status);
        }
    }

    public function testAMemberSeesOnlyReadableFolders(): void
    {
        $open = $this->root('Füxe & Söhne', true);
        $hidden = $this->root('Vorstand', false);
        $this->directory($open, 'Offen');
        $closed = $this->directory($open, 'Intern');
        $this->persistence->connection()->executeStatement('DELETE FROM files_grant WHERE directory_id = ?', [$closed]);
        $this->file($closed, 'geheim.txt', 'x');
        $this->file($hidden, 'protokoll.txt', 'x');
        $path = self::ROOT.rawurlencode('Füxe & Söhne'.$this->suffix).'/';

        self::assertSame([$path], $this->ownHrefs($this->send('PROPFIND', self::ROOT)));
        self::assertSame([$path, $path.'Offen/'], $this->ownHrefs($this->send('PROPFIND', $path)));

        $missing = $this->send('PROPFIND', self::ROOT.'Nirgends'.$this->suffix.'/');
        self::assertSame(404, $missing->status);
        foreach ([
            self::ROOT.'Vorstand'.$this->suffix.'/',
            self::ROOT.'Vorstand'.$this->suffix.'/protokoll.txt',
            $path.'Intern/',
            $path.'Intern/geheim.txt',
        ] as $unreadable) {
            foreach (['PROPFIND', 'GET'] as $method) {
                $answer = $this->send($method, $unreadable);
                self::assertSame([$missing->status, $missing->headers, $missing->body], [$answer->status, $answer->headers, $answer->body], $method.' '.$unreadable);
            }
        }
    }

    public function testAManagerWithThePermissionSeesEverything(): void
    {
        $this->directory($this->root('Vorstand', false), 'Intern');
        $this->permit([FilesPermission::Manage->value, FilesPermission::Mount->value]);
        $path = self::ROOT.'Vorstand'.$this->suffix.'/';

        self::assertSame([$path], $this->ownHrefs($this->send('PROPFIND', self::ROOT)));
        self::assertSame([$path, $path.'Intern/'], $this->ownHrefs($this->send('PROPFIND', $path)));
    }

    public function testARemovedDeviceIsAskedForItsPasswordAgain(): void
    {
        $this->root('Kasse', true);
        self::assertSame(207, $this->send('PROPFIND', self::ROOT)->status);

        self::assertNull($this->access($this->benId, [])->revokeDevice($this->device->device->id));

        $this->assertUnauthorized();
        self::assertSame(207, $this->send('PROPFIND', '/dav/books/members/')->status, 'The contacts are still answered, and empty.');
    }

    public function testABlockedAccountIsAskedForItsPasswordAgain(): void
    {
        self::assertNull($this->access('u-administrator', [AccessPermission::ManageUsers->value, AccessPermission::AdministerUsers->value])->setBlocked($this->benId, true));

        $this->assertUnauthorized();
        self::assertSame(207, $this->send('PROPFIND', '/dav/calendars/events/')->status);
    }

    public function testAPdfOpens(): void
    {
        $bytes = "%PDF-1.7\n".str_repeat('x', 100);
        $this->file($this->directory($this->root('Kasse', true), 'Belege'), 'Übersicht.pdf', $bytes);
        $directory = self::ROOT.'Kasse'.$this->suffix.'/Belege/';

        $listing = $this->send('PROPFIND', $directory);
        self::assertSame(1, preg_match('#<d:getetag>([^<]+)</d:getetag>#', $listing->body, $etag));
        self::assertStringContainsString('<d:getcontentlength>'.strlen($bytes).'</d:getcontentlength>', $listing->body);
        self::assertStringContainsString('<d:getcontenttype>application/pdf</d:getcontenttype>', $listing->body);
        self::assertSame(1, preg_match('#<d:getlastmodified>\w{3}, \d\d \w{3} \d{4} \d\d:\d\d:\d\d GMT</d:getlastmodified>#', $listing->body));

        // macOS may send the decomposed form of a name.
        $decomposed = \Normalizer::normalize('Übersicht.pdf', \Normalizer::FORM_D);
        self::assertIsString($decomposed);
        foreach (['Übersicht.pdf', $decomposed, 'übersicht.PDF'] as $name) {
            $file = $this->send('GET', $directory.rawurlencode($name));
            self::assertSame([200, 'application/pdf', html_entity_decode($etag[1]), (string) strlen($bytes), 'private'], [$file->status, $file->header('Content-Type'), $file->header('ETag'), $file->header('Content-Length'), $file->header('Cache-Control')]);
            self::assertStringStartsWith('attachment;', (string) $file->header('Content-Disposition'));
            self::assertNotNull($file->file);
            self::assertSame($bytes, file_get_contents($file->file->path));
        }
        self::assertSame(206, $this->send('GET', $directory.rawurlencode('Übersicht.pdf'), ['range' => 'bytes=0-3'])->status);
        self::assertSame(304, $this->send('GET', $directory.rawurlencode('Übersicht.pdf'), ['if-none-match' => html_entity_decode($etag[1])])->status);
        self::assertSame(405, $this->send('GET', $directory)->status);
    }

    public function testAListingNeedsNoMoreQueriesForMoreFiles(): void
    {
        $root = $this->root('Kasse', true);
        $this->file($root, 'eins.txt', '1');
        $path = self::ROOT.'Kasse'.$this->suffix.'/';
        // The first request of a device also stores when it was last used.
        self::assertSame(207, $this->send('PROPFIND', $path)->status);
        $few = $this->queriesOf($path);
        foreach (range(2, 12) as $number) {
            $this->file($root, $number.'.txt', 'x');
        }

        self::assertGreaterThan(0, $few);
        self::assertSame($few, $this->queriesOf($path));
        self::assertCount(13, $this->ownHrefs($this->send('PROPFIND', $path)));
    }

    /**
     * The responses are not sent, so their kernels hold the transfer slots
     * until the test ends.
     */
    public function testTheDriveAndTheBrowserShareTheTransferSlots(): void
    {
        $bytes = str_repeat('x', TransferLimit::FREE_BYTES + 1);
        $this->file($this->root('Kasse', true), 'film.txt', $bytes);
        $folder = self::ROOT.'Kasse'.$this->suffix.'/';
        $large = $this->dataDirectory.'/film.txt';
        file_put_contents($large, $bytes);
        $browser = new StubContentEntry('files', static fn (string $rest, Request $request): Response => Response::file($large, 'text/plain', 'film.txt', FileDisposition::Attachment, 'f-1', $request));

        self::assertSame(200, $this->send('GET', $folder.'film.txt')->status);
        self::assertSame(200, $this->kernel()->respondToContent(new Request('GET', '/content/files/f-1/film.txt', ['host' => 'kcms.test']), [$browser])->status);

        $refused = $this->send('GET', $folder.'film.txt');
        self::assertSame([503, '5', 'application/problem+json'], [$refused->status, $refused->header('Retry-After'), $refused->header('Content-Type')]);
        self::assertSame(207, $this->send('PROPFIND', $folder)->status);
        self::assertSame(200, $this->send('HEAD', $folder.'film.txt')->status);
        self::assertSame(206, $this->send('GET', $folder.'film.txt', ['range' => 'bytes=0-1023'])->status);
    }

    public function testADeviceCannotWrite(): void
    {
        $this->file($this->root('Kasse', true), 'plan.txt', 'x');
        foreach (['PUT', 'DELETE', 'MKCOL', 'MOVE', 'LOCK', 'PROPPATCH'] as $method) {
            self::assertSame(403, $this->send($method, self::ROOT.'Kasse'.$this->suffix.'/plan.txt')->status, $method);
        }
        self::assertSame(200, $this->send('GET', self::ROOT.'Kasse'.$this->suffix.'/plan.txt')->status);
    }

    public function testADatabaseFailureIsAnErrorAndNotAMissingFolder(): void
    {
        $this->root('Kasse', true);
        $connection = $this->persistence->connection();
        $connection->executeStatement('ALTER TABLE files_node RENAME COLUMN media_type TO media_type_gone');

        try {
            $responses = [$this->send('PROPFIND', self::ROOT), $this->send('PROPFIND', self::ROOT.'Kasse'.$this->suffix), $this->send('GET', self::ROOT.'Kasse'.$this->suffix.'/plan.txt')];
        } finally {
            $connection->executeStatement('ALTER TABLE files_node RENAME COLUMN media_type_gone TO media_type');
        }
        foreach ($responses as $response) {
            self::assertSame(500, $response->status);
        }
    }

    public function testTheContactsAndTheCalendarDoNotMentionTheFiles(): void
    {
        $root = $this->send('PROPFIND', '/dav/');

        self::assertSame(['/dav/', '/dav/me/', '/dav/books/', '/dav/calendars/'], self::hrefs($root));
        self::assertSame('1, 3, addressbook, calendar-access', $root->header('DAV'));
    }

    private function assertUnauthorized(): void
    {
        foreach (['PROPFIND', 'GET', 'PUT'] as $method) {
            $response = $this->send($method, self::ROOT);
            self::assertSame(401, $response->status, $method);
            self::assertSame('Basic realm="KCMS", charset="UTF-8"', $response->header('WWW-Authenticate'));
        }
    }

    private function queriesOf(string $path): int
    {
        $kernel = $this->kernel();
        $kernel->serveDav($this->request('PROPFIND', $path), static function (Response $response): void {
            self::assertSame(207, $response->status);
        });
        $context = $this->persistence->connection()->fetchOne("SELECT context FROM core_log WHERE correlation = ? AND channel = 'request'", [$kernel->log()->correlationId()]);
        self::assertIsString($context);
        $figures = json_decode($context, true, 8, JSON_THROW_ON_ERROR);
        self::assertIsArray($figures);
        self::assertSame('dav:files', $figures['operation'] ?? null);
        self::assertIsInt($figures['queries'] ?? null);

        return $figures['queries'];
    }

    /**
     * @param array<string, string> $headers
     */
    private function send(string $method, string $path, array $headers = []): Response
    {
        return $this->kernel()->respondToDav($this->request($method, $path, $headers));
    }

    /**
     * @param array<string, string> $headers
     */
    private function request(string $method, string $path, array $headers = []): Request
    {
        return new Request($method, $path, [
            'host' => 'kcms.test',
            'authorization' => 'Basic '.base64_encode('ben@verein.example:'.$this->device->password),
            'depth' => '1',
            ...$headers,
        ], 'PROPFIND' === $method ? self::LISTING : '');
    }

    /**
     * @return list<string>
     */
    private static function hrefs(Response $response): array
    {
        self::assertSame(207, $response->status, $response->body);
        preg_match_all('#<d:response>\s*<d:href>([^<]*)</d:href>#', $response->body, $matches);

        return $matches[1];
    }

    /**
     * The resources below the folders of this test.
     *
     * @return list<string>
     */
    private function ownHrefs(Response $response): array
    {
        return array_values(array_filter(self::hrefs($response), fn (string $href): bool => str_contains($href, $this->suffix)));
    }

    private function root(string $name, bool $readable): string
    {
        $id = $this->directory(null, $name.$this->suffix);
        if ($readable) {
            $this->persistence->connection()->executeStatement('INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$id, $this->group(), 'read']);
        }

        return $id;
    }

    /** A new directory has the grants of its parent. */
    private function directory(?string $parentId, string $name): string
    {
        $directory = $this->files()->createDirectory($parentId, $name);
        self::assertInstanceOf(EntryView::class, $directory);
        $this->nodes[] = $directory->id;

        return $directory->id;
    }

    private function file(string $directoryId, string $name, string $bytes): void
    {
        $temporary = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($temporary, $bytes);
        $file = $this->files()->upload($directoryId, $name, $temporary, OnConflict::Ask);
        self::assertInstanceOf(EntryView::class, $file);
        $this->nodes[] = $file->id;
    }

    private function files(): FilesFacade
    {
        $kernel = $this->kernel();
        $kernel->security()->authenticate(Principal::user(TestUserReference::of('u-manager'), [FilesPermission::Manage->value]));
        $files = $kernel->files();
        self::assertNotNull($files);

        return $files;
    }

    private function group(): string
    {
        return 'members.status:'.$this->testStatus();
    }

    /**
     * @param list<string> $permissions
     */
    private function permit(array $permissions): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM access_group_permission WHERE group_ref = ?', [$this->group()]);
        foreach ($permissions as $permission) {
            $connection->executeStatement('INSERT INTO access_group_permission (group_ref, permission) VALUES (?, ?)', [$this->group(), $permission]);
        }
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

        return new AccessFacade($this->persistence, $kernel->clock(), $security, new NullLogger(), $kernel->configuration(), $mailer, AccessPermission::cases(), [], new FixedParallelRequestLimit());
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
