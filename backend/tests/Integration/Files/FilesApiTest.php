<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Http\PublicApi\FormFile;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Psr\Log\NullLogger;

/**
 * The Dateiablage through the kernel against the database: the API that
 * the app calls, uploads as multipart requests, and the delivery of the
 * files below /content/files/ (PRD 009, ADR 040, ADR 041). Every API
 * response is checked against the bundled spec. The test removes the
 * rows and files it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesApiTest extends DatabaseTestCase
{
    private const string EMAIL = 'admin@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string PDF = "%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n";

    private string $dataDirectory;

    private string $token = '';

    private string $suffix;

    /** @var list<string> */
    private array $created = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $this->setAsideAccessRows();
        $this->dataDirectory = sys_get_temp_dir().'/kcms-files-api-'.bin2hex(random_bytes(4));
        $this->suffix = ' '.bin2hex(random_bytes(4));
        self::assertNull(new ConfigurationStore($this->dataDirectory.'/config')->write('installation', ['progress' => 'installed']));
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Admin', self::PASSWORD));
        $login = $this->call('v1/access.login', ['email' => self::EMAIL, 'password' => self::PASSWORD]);
        preg_match('/^__Host-kcms-session=([^;]+);/', $login->header('Set-Cookie') ?? '', $match);
        $this->token = $match[1] ?? '';
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM files_activity WHERE path LIKE ?', ['%'.$this->suffix.'%']);
        foreach (array_reverse($this->created) as $id) {
            $connection->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
        }
        $this->restoreAccessRows();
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

    public function testAnAdministratorCreatesARootAndUploadsAFile(): void
    {
        $root = $this->createRoot('Vorstand');

        $listing = self::body($this->call('v1/files.list', ['directoryId' => $root], $this->token));
        $directory = $listing['directory'];
        self::assertIsArray($directory);
        self::assertSame(['Vorstand'.$this->suffix, [], true], [$directory['name'] ?? null, $directory['path'] ?? null, $directory['canWrite'] ?? null]);
        self::assertSame([], $listing['entries']);
        self::assertIsInt($listing['uploadLimit']);
        self::assertGreaterThan(0, $listing['uploadLimit']);

        $file = self::body($this->upload($root, 'Convent 2026.pdf', self::PDF));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];
        self::assertSame(['file', 'Convent 2026.pdf', 'application/pdf', strlen(self::PDF), 'Admin'], [$file['kind'], $file['name'], $file['mediaType'], $file['size'], $file['updatedBy']]);
        self::assertIsString($file['updatedAt']);
        self::assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/', $file['updatedAt']);

        $entries = self::body($this->call('v1/files.list', ['directoryId' => $root], $this->token))['entries'];
        self::assertIsArray($entries);
        self::assertSame([$file['id']], array_column($entries, 'id'));
    }

    public function testRefusalsCarryTheirCode(): void
    {
        $root = $this->createRoot('Kasse');
        $file = self::body($this->upload($root, 'Haushalt.xlsx', 'v1'));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];

        $unknown = $this->call('v1/files.list', ['directoryId' => '00000000-0000-4000-8000-00000000f11e'], $this->token);
        self::assertSame([422, 1], [$unknown->status, self::body($unknown)['code'] ?? null]);
        $invalid = $this->call('v1/files.directory.create', ['parentId' => $root, 'name' => 'a/b'], $this->token);
        self::assertSame([422, 2], [$invalid->status, self::body($invalid)['code'] ?? null]);
        $taken = $this->upload($root, 'HAUSHALT.xlsx', 'v2');
        self::assertSame([422, 3], [$taken->status, self::body($taken)['code'] ?? null]);
        $rootTaken = $this->call('v1/files.directory.create', ['parentId' => null, 'name' => 'kasse'.$this->suffix], $this->token);
        self::assertSame([422, 3], [$rootTaken->status, self::body($rootTaken)['code'] ?? null]);

        $kept = self::body($this->upload($root, 'Haushalt.xlsx', 'v2', 'keepBoth'));
        self::assertIsString($kept['id']);
        $this->created[] = $kept['id'];
        self::assertSame('Haushalt (2).xlsx', $kept['name']);
    }

    public function testReplaceOverwritesTheFileInPlace(): void
    {
        $root = $this->createRoot('Fuchsmajor');
        $file = self::body($this->upload($root, 'Fuxenprüfung.pdf', 'Entwurf'));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];

        $replaced = self::body($this->upload($root, 'fuxenprüfung.pdf', self::PDF, 'replace'));

        self::assertSame([$file['id'], 'Fuxenprüfung.pdf', 'application/pdf', strlen(self::PDF)], [$replaced['id'], $replaced['name'], $replaced['mediaType'], $replaced['size']]);
        $entries = self::body($this->call('v1/files.list', ['directoryId' => $root], $this->token))['entries'];
        self::assertIsArray($entries);
        self::assertSame([$file['id']], array_column($entries, 'id'));
        $content = $this->content('GET', '/content/files/'.$file['id'].'/x.pdf', '', $this->token);
        self::assertSame(200, $content->status);
        self::assertNotNull($content->file);
        self::assertSame(self::PDF, file_get_contents($content->file->path));
    }

    public function testUploadsNeedASessionAndAFileWithinTheLimit(): void
    {
        $root = $this->createRoot('Archiv');

        self::assertSame(401, $this->upload($root, 'a.txt', 'a', token: null)->status);
        self::assertSame(401, $this->call('v1/files.list', ['directoryId' => null])->status);

        $tooLarge = $this->multipart(['meta' => json_encode(['directoryId' => $root, 'onConflict' => 'ask'], JSON_THROW_ON_ERROR)], ['file' => new FormFile('Film.mp4', '', 0, UPLOAD_ERR_INI_SIZE)]);
        self::assertSame(413, $tooLarge->status);
        $missing = $this->multipart(['meta' => json_encode(['directoryId' => $root, 'onConflict' => 'ask'], JSON_THROW_ON_ERROR)], []);
        self::assertSame(400, $missing->status);
        $badMeta = $this->multipart(['meta' => '{"directoryId": 1}'], ['file' => new FormFile('a.txt', $this->temporary('a'), 1)]);
        self::assertSame(400, $badMeta->status);
    }

    public function testFilesAreDeliveredInlineOnlyWhenSafe(): void
    {
        $root = $this->createRoot('Fuchsmajor');
        $pdf = self::body($this->upload($root, 'Fuxenprüfung.pdf', self::PDF));
        $html = self::body($this->upload($root, 'Kneipe.html', "<!DOCTYPE html><html><body><script>alert(1)</script></body></html>\n"));
        self::assertIsString($pdf['id']);
        self::assertIsString($html['id']);
        $this->created[] = $pdf['id'];
        $this->created[] = $html['id'];
        $pdfPath = '/content/files/'.$pdf['id'].'/'.rawurlencode('Fuxenprüfung.pdf');

        $inline = $this->content('GET', $pdfPath, '', $this->token);
        self::assertSame(200, $inline->status);
        self::assertSame('application/pdf', $inline->header('Content-Type'));
        self::assertStringStartsWith('inline', $inline->header('Content-Disposition') ?? '');
        self::assertStringContainsString("filename*=UTF-8''Fuxenpr%C3%BCfung.pdf", $inline->header('Content-Disposition') ?? '');
        self::assertNotNull($inline->header('ETag'));

        $download = $this->content('GET', $pdfPath, 'download', $this->token);
        self::assertStringStartsWith('attachment', $download->header('Content-Disposition') ?? '');

        $script = $this->content('GET', '/content/files/'.$html['id'].'/Kneipe.html', '', $this->token);
        self::assertSame(200, $script->status);
        self::assertStringStartsWith('attachment', $script->header('Content-Disposition') ?? '', 'HTML is never shown in the browser.');

        self::assertSame(401, $this->content('GET', $pdfPath, '')->status);
        self::assertSame(404, $this->content('GET', '/content/files/00000000-0000-4000-8000-00000000f11e/x.pdf', '', $this->token)->status);
        self::assertSame(404, $this->content('GET', '/content/files/'.$root.'/Fuchsmajor', '', $this->token)->status, 'A directory is no file.');
        self::assertSame(404, $this->content('GET', '/content/files/'.$pdf['id'], '', $this->token)->status);
    }

    public function testGrantsAreDescribedSetAndSearched(): void
    {
        $root = $this->createRoot('Bierwart');
        $file = self::body($this->upload($root, 'Bestand.pdf', self::PDF));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];

        $info = self::body($this->call('v1/files.directory.info', ['directoryId' => $root], $this->token));
        self::assertSame([[], true, 1, 0, strlen(self::PDF), 'Admin', 'Admin'], [$info['grants'], $info['canEditGrants'], $info['files'], $info['directories'], $info['size'], $info['createdBy'], $info['updatedBy']]);

        $groups = self::body($this->call('v1/files.groups.search', ['query' => ''], $this->token))['groups'];
        self::assertIsArray($groups);

        $member = $this->call('v1/files.grants.set', ['directoryId' => $root, 'grants' => [['groupRef' => 'members.member:1', 'level' => 'read']]], $this->token);
        self::assertSame([422, 6], [$member->status, self::body($member)['code'] ?? null]);
        $unknown = $this->call('v1/files.grants.set', ['directoryId' => '00000000-0000-4000-8000-00000000f11e', 'grants' => []], $this->token);
        self::assertSame([422, 1], [$unknown->status, self::body($unknown)['code'] ?? null]);
        self::assertSame(['grants' => []], self::body($this->call('v1/files.grants.set', ['directoryId' => $root, 'grants' => []], $this->token)));
        self::assertSame(401, $this->call('v1/files.directory.info', ['directoryId' => $root])->status);
    }

    public function testItemsAreRenamedMovedAndDeleted(): void
    {
        $root = $this->createRoot('Ablage');
        $directory = self::body($this->call('v1/files.directory.create', ['parentId' => $root, 'name' => 'Ordner'], $this->token));
        self::assertIsString($directory['id']);
        $this->created[] = $directory['id'];
        $file = self::body($this->upload($root, 'Notiz.txt', 'Hallo'));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];

        self::assertSame('Merkzettel.txt', self::body($this->call('v1/files.rename', ['id' => $file['id'], 'name' => 'Merkzettel.txt'], $this->token))['name'] ?? null);
        self::assertSame(['gains' => [], 'loses' => [], 'conflicts' => []], self::body($this->call('v1/files.move.preview', ['ids' => [$file['id']], 'targetId' => $directory['id']], $this->token)));
        $own = $this->call('v1/files.move', ['ids' => [$directory['id']], 'targetId' => $directory['id'], 'onConflict' => 'ask'], $this->token);
        self::assertSame([422, 7], [$own->status, self::body($own)['code'] ?? null]);
        $moved = self::body($this->call('v1/files.move', ['ids' => [$file['id']], 'targetId' => $directory['id'], 'onConflict' => 'ask'], $this->token));
        self::assertSame(1, count(self::list($moved['entries'] ?? null)));
        self::assertSame(['files' => 1, 'directories' => 1], self::body($this->call('v1/files.delete.preview', ['ids' => [$directory['id']]], $this->token)));
        self::assertSame(['deleted' => 2], self::body($this->call('v1/files.delete', ['ids' => [$directory['id']]], $this->token)));

        $activity = self::body($this->call('v1/files.activity.list', ['cursor' => null], $this->token));
        self::assertEqualsCanonicalizing(['delete', 'move'], array_slice(array_map(static fn (mixed $entry): mixed => is_array($entry) ? $entry['action'] : null, self::list($activity['entries'] ?? null)), 0, 2));
        self::assertSame(400, $this->call('v1/files.activity.list', ['cursor' => 'x'], $this->token)->status);
        self::assertArrayHasKey('freeBytes', self::body($this->call('v1/files.usage', [], $this->token)));
        $settings = self::body($this->call('v1/files.settings.get', [], $this->token));
        self::assertSame($settings, self::body($this->call('v1/files.settings.save', ['activityRetentionMonths' => $settings['activityRetentionMonths'] ?? null], $this->token)));
        self::assertSame(400, $this->call('v1/files.settings.save', ['activityRetentionMonths' => 0], $this->token)->status);
    }

    public function testFilesAreSearchedWithinAFolder(): void
    {
        $root = $this->createRoot('Protokollarchiv');
        $file = self::body($this->upload($root, 'Convent 2026.pdf', self::PDF));
        self::assertIsString($file['id']);
        $this->created[] = $file['id'];
        $empty = ['words' => [], 'phrases' => [], 'excluded' => [], 'folders' => [], 'uploadedBy' => [], 'changedBy' => [], 'formats' => [], 'uploaded' => [], 'changed' => [], 'offset' => 0, 'limit' => 20];

        $found = self::body($this->call('v1/files.search', [
            ...$empty,
            'words' => ['convent'],
            'folders' => [['values' => ['Protokollarchiv'.$this->suffix], 'negated' => false]],
            'formats' => [['values' => ['pdf'], 'negated' => false]],
            'uploaded' => [['from' => '2000-01-01']],
            'sort' => ['field' => 'relevance', 'direction' => 'desc'],
        ], $this->token));
        self::assertSame(1, $found['total']);
        $entry = self::list($found['entries'])[0] ?? null;
        self::assertIsArray($entry);
        self::assertSame(
            [$file['id'], 'file', 'Convent 2026.pdf', $root, ['Protokollarchiv'.$this->suffix], 'Admin', [[0, 7]]],
            [$entry['id'], $entry['kind'], $entry['name'], $entry['directoryId'], $entry['path'], $entry['updatedBy'], $entry['highlights']],
        );
        self::assertSame(400, $this->call('v1/files.search', [...$empty, 'uploaded' => [['from' => '2026-02-30']]], $this->token)->status);
        self::assertSame(401, $this->call('v1/files.search', $empty)->status);
    }

    /**
     * @return list<mixed>
     */
    private static function list(mixed $value): array
    {
        self::assertIsList($value);

        return $value;
    }

    private function createRoot(string $name): string
    {
        $root = self::body($this->call('v1/files.directory.create', ['parentId' => null, 'name' => $name.$this->suffix], $this->token));
        self::assertIsString($root['id']);
        $this->created[] = $root['id'];

        return $root['id'];
    }

    private function upload(string $directoryId, string $name, string $bytes, string $onConflict = 'ask', ?string $token = ''): Response
    {
        return $this->multipart(
            ['meta' => json_encode(['directoryId' => $directoryId, 'onConflict' => $onConflict], JSON_THROW_ON_ERROR)],
            ['file' => new FormFile($name, $this->temporary($bytes), strlen($bytes))],
            '' === $token ? $this->token : $token,
        );
    }

    /**
     * @param array<string, string>   $fields
     * @param array<string, FormFile> $files
     */
    private function multipart(array $fields, array $files, ?string $token = ''): Response
    {
        $headers = ['host' => 'kcms.test', 'origin' => 'https://kcms.test', 'content-type' => 'multipart/form-data; boundary=kcms'];
        $token = '' === $token ? $this->token : $token;
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }
        $response = $this->kernel()->respondToApi(new Request('POST', '/api/v1/files.upload', $headers, remoteAddress: '192.0.2.10', formFields: $fields, formFiles: $files));
        if (413 !== $response->status) {
            ApiSpecification::bundled()->assertResponseMatches('v1/files.upload', $response);
        }

        return $response;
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

    private function content(string $method, string $path, string $query, ?string $token = null): Response
    {
        $headers = ['host' => 'kcms.test'];
        if (null !== $token) {
            $headers['cookie'] = '__Host-kcms-session='.$token;
        }

        return $this->kernel()->respondToContent(new Request($method, $path, $headers, query: $query));
    }

    private function temporary(string $bytes): string
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($path, $bytes);

        return $path;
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
    private static function body(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);

        return is_array($body) ? $body : [];
    }
}
