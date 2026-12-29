<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\App\Composition\Kernel;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\DataAccess\SqlPageStore;
use Kcms\Features\Website\Domain\Model\Block;
use Kcms\Features\Website\Domain\Model\Page;
use Kcms\Features\Website\Domain\Model\Revision;
use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\Model\Slug;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Psr\Log\NullLogger;

/**
 * Pages in the test database, stored through the port of the Website
 * feature, and kernels that answer for them. The test removes its pages
 * and restores the homepage, the contact address, and the navigation.
 */
abstract class WebsiteTestCase extends DatabaseTestCase
{
    protected const string EMAIL = 'anna@verein.example';

    protected const string PASSWORD = 'correct horse battery staple';

    protected const string AUTHOR = '00000000-0000-4000-8000-000000000001';

    /** Every page of the test, so an interrupted run is cleaned up too. */
    protected const string SLUG_PREFIX = 'integration-test-';

    protected TemporaryDirectory $data;

    protected SqlPageStore $store;

    /** @var array<string, mixed> */
    private array $settings = [];

    /** @var list<array<string, mixed>> */
    private array $navigation = [];

    /** @var list<Kernel> */
    private array $kernels = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->setAsideAccessRows();
        $this->store = new SqlPageStore($this->persistence, new NullLogger());
        $connection = $this->persistence->connection();
        $this->settings = $connection->fetchAssociative('SELECT homepage_page_id, contact_email FROM website_settings') ?: [];
        $this->navigation = $connection->fetchAllAssociative('SELECT position, label, page_id, url FROM website_navigation');
        $this->clearSite();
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
        $this->clearSite();
        $this->deletePages();
        $connection->update('website_settings', $this->settings, ['id' => 1]);
        foreach ($this->navigation as $entry) {
            $connection->insert('website_navigation', $entry);
        }
        $this->restoreAccessRows();
        $this->data->remove();
        parent::tearDown();
    }

    /**
     * @param list<Block> $blocks
     *
     * @return string the ID of the page
     */
    protected function storePage(string $name, array $blocks, bool $isPublished = true): string
    {
        $page = new Page(self::uuid(), self::slug($name), null, new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC')));
        $revision = self::revision($page->id, 1, $blocks);
        self::assertNull($this->store->insertPage($page, $revision));
        if ($isPublished) {
            self::assertNull($this->store->publish($page->id, 1));
        }

        return $page->id;
    }

    /**
     * @param list<Block> $blocks
     */
    protected static function revision(string $pageId, int $number, array $blocks, Seo $seo = new Seo()): Revision
    {
        return new Revision(self::uuid(), $pageId, $number, self::AUTHOR, new \DateTimeImmutable('2026-12-29 12:00:00', new \DateTimeZone('UTC')), 'Titel', $blocks, $seo);
    }

    protected static function slug(string $name): Slug
    {
        $slug = Slug::parse(self::SLUG_PREFIX.$name);
        self::assertInstanceOf(Slug::class, $slug);

        return $slug;
    }

    protected static function uuid(): string
    {
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex(random_bytes(16)), 4));
    }

    /**
     * @param array<string, string> $headers
     */
    protected function get(string $path, array $headers = [], string $query = ''): Response
    {
        return $this->kernel()->respondToPublicPage(new Request('GET', $path, ['host' => 'kcms.test', ...$headers], query: $query));
    }

    protected function kernel(): Kernel
    {
        $environment = [];
        foreach (['DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'] as $name) {
            $environment[$name] = (string) getenv($name);
        }
        $kernel = Kernel::open(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), $environment);
        self::assertInstanceOf(Kernel::class, $kernel);

        return $this->kernels[] = $kernel;
    }

    /**
     * @return string the session cookie of an administrator, who holds every permission
     */
    protected function logInAdministrator(): string
    {
        self::assertNull($this->kernel()->access()?->createFirstAdministrator(self::EMAIL, 'Anna', self::PASSWORD));
        $login = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/access.login',
            ['content-type' => 'application/json', 'host' => 'kcms.test', 'origin' => 'https://kcms.test'],
            json_encode(['email' => self::EMAIL, 'password' => self::PASSWORD], JSON_THROW_ON_ERROR),
        ));
        self::assertSame(1, preg_match('/^(__Host-kcms-session=[^;]+);/', $login->header('Set-Cookie') ?? '', $match));

        return $match[1];
    }

    private function clearSite(): void
    {
        $this->persistence->connection()->executeStatement('UPDATE website_settings SET homepage_page_id = NULL, contact_email = NULL');
        $this->persistence->connection()->executeStatement('DELETE FROM website_navigation');
    }

    private function deletePages(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('UPDATE website_page SET published_revision_id = NULL WHERE slug LIKE ?', [self::SLUG_PREFIX.'%']);
        $connection->executeStatement('DELETE FROM website_page WHERE slug LIKE ?', [self::SLUG_PREFIX.'%']);
    }
}
