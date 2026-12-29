<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Pages;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Pages\DataAccess\SqlPageStore;
use Kcms\Features\Pages\Domain\Model\Block;
use Kcms\Features\Pages\Domain\Model\Page;
use Kcms\Features\Pages\Domain\Model\PublishedRevision;
use Kcms\Features\Pages\Domain\Model\Revision;
use Kcms\Features\Pages\Domain\Model\Slug;
use Kcms\Features\Pages\Domain\Ports\InsertPageFailure;
use Kcms\Features\Pages\Domain\Ports\InsertRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\PublishedRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\PublishRevisionFailure;
use Kcms\Features\Pages\Domain\Ports\SelectHomepageFailure;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Psr\Log\NullLogger;

/**
 * The public pages through the kernel, stored through the port of the
 * Pages feature. The test removes its pages and restores the homepage.
 *
 * @internal
 *
 * @coversNothing
 */
final class PublicPagesTest extends DatabaseTestCase
{
    private const string EMAIL = 'anna@verein.example';

    private const string PASSWORD = 'correct horse battery staple';

    private const string AUTHOR = '00000000-0000-4000-8000-000000000001';

    /** Every page of the test, so an interrupted run is cleaned up too. */
    private const string SLUG_PREFIX = 'integration-test-';

    private TemporaryDirectory $data;

    private SqlPageStore $store;

    private ?string $homepage = null;

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->store = new SqlPageStore($this->persistence, new NullLogger());
        $homepage = $this->persistence->connection()->fetchOne('SELECT homepage_page_id FROM pages_settings');
        $this->homepage = is_string($homepage) ? $homepage : null;
        $this->selectNoHomepage();
        $this->deletePages();
        $this->data = new TemporaryDirectory();
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('installation', ['progress' => 'installed']));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        foreach ($this->kernels as $kernel) {
            $kernel->log()->flush();
            $connection->executeStatement('DELETE FROM core_log WHERE correlation = ?', [$kernel->log()->correlationId()]);
            $kernel->persistence()?->connection()->close();
        }
        $this->selectNoHomepage();
        $this->deletePages();
        $connection->executeStatement('UPDATE pages_settings SET homepage_page_id = ?', [$this->homepage]);
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    public function testThePublishedHomepageIsRendered(): void
    {
        $page = $this->storePage('start', [
            new Block('b1', 'core/text/v1', ['title' => 'Haus & <Hof>', 'text' => "Ein **starker** Bund.\n\n<script>alert(1)</script>"]),
            new Block('b2', 'publisher/unknown/v1', ['text' => 'Verborgen']),
        ]);
        self::assertNull($this->store->selectHomepage($page));

        $response = $this->get('/');

        self::assertSame(200, $response->status);
        self::assertSame('text/html; charset=utf-8', $response->header('Content-Type'));
        self::assertSame('private, no-cache', $response->header('Cache-Control'));
        self::assertStringContainsString('<h2>Haus &amp; &lt;Hof&gt;</h2>', $response->body);
        self::assertStringContainsString('<strong>starker</strong>', $response->body);
        self::assertStringContainsString('&lt;script&gt;alert(1)', $response->body);
        self::assertStringNotContainsString('<script', $response->body);
        self::assertStringNotContainsString('Verborgen', $response->body);
        self::assertStringContainsString('href="/content/pages/public.css"', $response->body);

        $redirect = $this->get('/'.self::SLUG_PREFIX.'start');
        self::assertSame([302, '/'], [$redirect->status, $redirect->header('Location')]);
    }

    public function testThePlaceholderStaysUntilAHomepageIsPublished(): void
    {
        self::assertStringContainsString('<h1>Public site</h1>', $this->get('/')->body);

        $page = $this->storePage('start', [], isPublished: false);
        self::assertNull($this->store->selectHomepage($page));

        $response = $this->get('/');
        self::assertSame(200, $response->status);
        self::assertStringContainsString('<h1>Public site</h1>', $response->body);
    }

    public function testAPageIsShownAtItsSlugWhileItIsPublished(): void
    {
        $page = $this->storePage('haus', [new Block('b1', 'core/text/v1', ['text' => 'Unser Haus'])]);
        $path = '/'.self::SLUG_PREFIX.'haus';

        self::assertSame(200, $this->get($path)->status);
        self::assertStringContainsString('Unser Haus', $this->get($path)->body);

        self::assertNull($this->store->publish($page, null));
        self::assertSame(404, $this->get($path)->status);
    }

    public function testUnknownAndUnpublishedAddressesAnswerTheSame(): void
    {
        $this->storePage('entwurf', [new Block('b1', 'core/text/v1', ['text' => 'Geheim'])], isPublished: false);

        $draft = $this->get('/'.self::SLUG_PREFIX.'entwurf');
        $unknown = $this->get('/'.self::SLUG_PREFIX.'unbekan');

        foreach ([$draft, $unknown, $this->get('/a/b'), $this->get('/%C3%BCber'), $this->get('/index.php')] as $response) {
            self::assertSame(404, $response->status);
            self::assertSame('private, no-store', $response->header('Cache-Control'));
            self::assertSame('noindex', $response->header('X-Robots-Tag'));
            self::assertStringContainsString('Seite nicht gefunden', $response->body);
        }
        self::assertSame(str_replace('entwurf', 'unbekan', $draft->body), $unknown->body);
        self::assertStringContainsString('href="/app/login?next=%2F'.self::SLUG_PREFIX.'entwurf"', $draft->body);
    }

    public function testALoggedInVisitorIsNotOfferedTheLogin(): void
    {
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
        $login = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/access.login',
            ['content-type' => 'application/json', 'host' => 'kcms.test', 'origin' => 'https://kcms.test'],
            json_encode(['email' => self::EMAIL, 'password' => self::PASSWORD], JSON_THROW_ON_ERROR),
        ));
        self::assertSame(1, preg_match('/^(__Host-kcms-session=[^;]+);/', $login->header('Set-Cookie') ?? '', $match));

        $response = $this->get('/unbekannt', ['cookie' => $match[1]]);

        self::assertSame(404, $response->status);
        self::assertStringNotContainsString('Anmelden', $response->body);
    }

    public function testOtherMethodsAreRefused(): void
    {
        self::assertSame(405, $this->kernel()->respondToPublicPage(new Request('POST', '/'))->status);
    }

    public function testUnreadableContentFailsWithoutDetails(): void
    {
        $page = $this->storePage('kaputt', []);
        $this->persistence->connection()->executeStatement('UPDATE pages_revision SET blocks = ? WHERE page_id = ?', ['[{"id": 1}]', $page]);

        self::assertSame(500, $this->get('/'.self::SLUG_PREFIX.'kaputt')->status);
    }

    public function testTheStyleSheetIsDelivered(): void
    {
        $response = $this->kernel()->respondToContent(new Request('GET', '/content/pages/public.css'));

        self::assertSame(200, $response->status);
        self::assertSame('text/css; charset=utf-8', $response->header('Content-Type'));
        self::assertNotNull($response->file);
        $etag = $response->header('ETag') ?? '';
        self::assertSame(304, $this->kernel()->respondToContent(new Request('GET', '/content/pages/public.css', ['if-none-match' => $etag]))->status);
        self::assertSame(404, $this->kernel()->respondToContent(new Request('GET', '/content/pages/PagesContentEntry.php'))->status);
    }

    public function testTheStoreKeepsRevisionsApart(): void
    {
        $blocks = [new Block('b1', 'core/text/v1', ['title' => 'Ä "/"', 'text' => 'x']), new Block('b2', 'core/text/v1', [])];
        $first = $this->storePage('eins', $blocks);
        $second = $this->storePage('zwei', []);

        $read = $this->store->published(self::slug('eins'));
        self::assertInstanceOf(PublishedRevision::class, $read);
        self::assertEquals($blocks, $read->revision->blocks);
        self::assertSame([1, 'Titel', false], [$read->revision->number, $read->revision->title, $read->isHomepage]);
        self::assertSame(PublishedRevisionFailure::NotFound, $this->store->published(self::slug('drei')));

        self::assertSame(InsertPageFailure::SlugTaken, $this->store->insertPage(new Page(self::uuid(), self::slug('eins'), null, new \DateTimeImmutable())));
        self::assertSame(InsertRevisionFailure::NumberTaken, $this->store->insertRevision(self::revision($first, 1, [])));
        self::assertSame(PublishRevisionFailure::UnknownRevision, $this->store->publish($second, $read->revision->id), 'A revision belongs to one page.');
        self::assertSame(SelectHomepageFailure::UnknownPage, $this->store->selectHomepage(self::uuid()));
    }

    /**
     * @param list<Block> $blocks
     *
     * @return string the ID of the page
     */
    private function storePage(string $name, array $blocks, bool $isPublished = true): string
    {
        $page = new Page(self::uuid(), self::slug($name), null, new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC')));
        $revision = self::revision($page->id, 1, $blocks);
        self::assertNull($this->store->insertPage($page));
        self::assertNull($this->store->insertRevision($revision));
        if ($isPublished) {
            self::assertNull($this->store->publish($page->id, $revision->id));
        }

        return $page->id;
    }

    /**
     * @param list<Block> $blocks
     */
    private static function revision(string $pageId, int $number, array $blocks): Revision
    {
        return new Revision(self::uuid(), $pageId, $number, self::AUTHOR, new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC')), 'Titel', $blocks);
    }

    private static function slug(string $name): Slug
    {
        $slug = Slug::parse(self::SLUG_PREFIX.$name);
        self::assertInstanceOf(Slug::class, $slug);

        return $slug;
    }

    private static function uuid(): string
    {
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex(random_bytes(16)), 4));
    }

    private function selectNoHomepage(): void
    {
        $this->persistence->connection()->executeStatement('UPDATE pages_settings SET homepage_page_id = NULL');
    }

    private function deletePages(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('UPDATE pages_page SET published_revision_id = NULL WHERE slug LIKE ?', [self::SLUG_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM pages_page WHERE slug LIKE ?', [self::SLUG_PREFIX.'%']);
    }

    /**
     * @param array<string, string> $headers
     */
    private function get(string $path, array $headers = []): Response
    {
        return $this->kernel()->respondToPublicPage(new Request('GET', $path, ['host' => 'kcms.test', ...$headers]));
    }

    private function kernel(): Kernel
    {
        $environment = [];
        foreach (['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as $name) {
            $environment[$name] = (string) getenv($name);
        }
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);

        return $this->kernels[] = $kernel;
    }
}
