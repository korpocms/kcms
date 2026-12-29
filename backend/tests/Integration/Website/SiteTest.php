<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Website;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\Model\Seo;
use Kcms\Features\Website\Domain\PublicApi\ChangeSlugDenied;
use Kcms\Features\Website\Domain\PublicApi\NavigationDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveNavigationDenied;
use Kcms\Features\Website\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Website\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Website\Domain\PublicApi\SiteSettingsView;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Api\Models\WebsiteErrorCode;
use Kcms\Tests\Integration\ApiSpecification;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Website\Fakes\FixedUpcomingEvents;
use Psr\Log\NullLogger;

/**
 * The navigation, the settings of the site, the addresses of pages, and
 * what search engines get, through the kernel and checked against the
 * spec (ADR 029).
 *
 * @internal
 *
 * @coversNothing
 */
final class SiteTest extends WebsiteTestCase
{
    private const string MAIN_ADDRESS = 'https://kcms.test';

    private string $cookie = '';

    public function testTheNavigationLeadsToVisiblePagesAndOtherSites(): void
    {
        $this->cookie = $this->logInAdministrator();
        $home = $this->storePage('start', []);
        $house = $this->storePage('haus', []);
        $draft = $this->storePage('entwurf', [], isPublished: false);
        $this->succeed('website.settings.save', ['homepageId' => $home, 'contactEmail' => null]);
        $entries = [
            ['label' => 'Start', 'pageId' => $home, 'url' => null],
            ['label' => 'Haus & <Hof>', 'pageId' => $house, 'url' => null],
            ['label' => 'Geheim', 'pageId' => $draft, 'url' => null],
            ['label' => 'Verband', 'pageId' => null, 'url' => 'https://verband.example/kv?a=1&b=2#x'],
        ];
        $this->succeed('website.navigation.save', ['entries' => [[...$entries[0], 'label' => ' Start '], ...array_slice($entries, 1)]]);
        self::assertEquals(['entries' => $entries], $this->succeed('website.navigation.get', []));

        $path = '/'.self::SLUG_PREFIX.'haus';
        $html = $this->get($path)->body;
        self::assertStringContainsString('<a href="/">Start</a>', $html);
        self::assertStringContainsString('<a href="'.$path.'" aria-current="page">Haus &amp; &lt;Hof&gt;</a>', $html);
        self::assertStringContainsString('<a href="https://verband.example/kv?a=1&amp;b=2#x">Verband</a>', $html);
        self::assertStringNotContainsString('Geheim', $html);
        self::assertStringNotContainsString('<script', $html);
        self::assertStringContainsString('<a href="/" aria-current="page">Start</a>', $this->get('/')->body);
        $missing = $this->get('/'.self::SLUG_PREFIX.'fort')->body;
        self::assertStringContainsString('>Verband</a>', $missing);
        self::assertStringNotContainsString('aria-current', $missing);

        self::assertNull($this->store->publish($draft, 1));
        self::assertStringContainsString('Geheim', $this->get($path)->body);
        self::assertNull($this->store->unpublish($draft));
        self::assertNull($this->store->deletePage($draft));
        self::assertCount(3, (array) $this->succeed('website.navigation.get', [])['entries'], 'An entry goes with its page.');
    }

    public function testInvalidEntriesAreRefusedAtTheirFields(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);
        $external = static fn (string $url): array => ['label' => 'Link', 'pageId' => null, 'url' => $url];

        $response = $this->respond('website.navigation.save', ['entries' => [
            ['label' => ' ', 'pageId' => $page, 'url' => null],
            ['label' => str_repeat('ä', 101), 'pageId' => null, 'url' => null],
            ['label' => 'Beides', 'pageId' => $page, 'url' => 'https://verband.example'],
            $external('http://verband.example'),
            $external('javascript:alert(1)'),
            $external('https://'),
            $external('https://name@verband.example'),
            $external("https://verband.example/a\nb"),
            $external('https://münchen.example/ä'),
            $external('https://verband.example:8443?x'),
        ]]);

        self::assertSame(400, $response->status);
        self::assertSame(
            ['/entries/0/label', '/entries/1/label', '/entries/1', '/entries/2', '/entries/3/url', '/entries/4/url', '/entries/5/url', '/entries/6/url', '/entries/7/url'],
            self::pointers($response),
        );
        $this->succeed('website.navigation.save', ['entries' => [$external('https://verband.example')]]);
        self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal('website.navigation.save', ['entries' => [['label' => 'Fort', 'pageId' => self::uuid(), 'url' => null]]]));
        self::assertCount(1, (array) $this->succeed('website.navigation.get', [])['entries'], 'A refused save changes nothing.');
    }

    public function testTheHomepageIsAPublishedPageAndStaysChosen(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('start', []);
        $other = $this->storePage('haus', []);
        $draft = $this->storePage('entwurf', [], isPublished: false);
        $settings = static fn (?string $homepage, ?string $email = null): array => ['homepageId' => $homepage, 'contactEmail' => $email];

        self::assertSame($settings(null), $this->succeed('website.settings.get', []));
        $this->succeed('website.settings.save', $settings(null, 'aktivitas@verein.example'));
        self::assertSame(WebsiteErrorCode::NotPublished, $this->refusal('website.settings.save', $settings($draft)));
        self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal('website.settings.save', $settings(self::uuid())));
        self::assertSame(['/contactEmail'], self::pointers($this->respond('website.settings.save', $settings($page, 'niemand'))));
        self::assertSame($settings(null, 'aktivitas@verein.example'), $this->succeed('website.settings.get', []));
        self::assertStringContainsString('Public site', $this->get('/')->body);

        $this->succeed('website.settings.save', $settings($page));
        self::assertStringContainsString('<h1>Titel</h1>', $this->get('/')->body);
        self::assertSame(['/homepageId'], self::pointers($this->respond('website.settings.save', $settings(null))));
        $this->succeed('website.settings.save', $settings($other));
        self::assertSame($settings($other), $this->succeed('website.settings.get', []));
        self::assertSame(200, $this->get('/'.self::SLUG_PREFIX.'start')->status);
        self::assertSame(302, $this->get('/'.self::SLUG_PREFIX.'haus')->status);
    }

    public function testAPageMovesToAnotherAddress(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);
        $this->storePage('garten', []);
        $move = fn (string $slug, ?string $id = null): array => ['pageId' => $id ?? $page, 'slug' => $slug];

        $this->succeed('website.pages.changeSlug', $move(self::SLUG_PREFIX.'heim'));
        self::assertSame([404, 200], [$this->get('/'.self::SLUG_PREFIX.'haus')->status, $this->get('/'.self::SLUG_PREFIX.'heim')->status]);
        $this->succeed('website.pages.changeSlug', $move(self::SLUG_PREFIX.'heim'));
        self::assertSame(WebsiteErrorCode::SlugTaken, $this->refusal('website.pages.changeSlug', $move(self::SLUG_PREFIX.'garten')));
        self::assertSame(WebsiteErrorCode::SlugReserved, $this->refusal('website.pages.changeSlug', $move('content')));
        self::assertSame(WebsiteErrorCode::UnknownPage, $this->refusal('website.pages.changeSlug', $move(self::SLUG_PREFIX.'neu', self::uuid())));
        self::assertSame(['/slug'], self::pointers($this->respond('website.pages.changeSlug', $move('sitemap.xml'))));
        $this->succeed('website.pages.changeSlug', $move(self::SLUG_PREFIX.'haus'));
    }

    public function testASavedRevisionKeepsWhatItTellsSearchEngines(): void
    {
        $this->cookie = $this->logInAdministrator();
        $page = $this->storePage('haus', []);
        $save = static fn (int $base): array => ['pageId' => $page, 'baseRevision' => $base, 'title' => 'Haus', 'blocks' => []];
        $noImage = ['id' => null, 'alt' => '', 'isDecorative' => false];
        $seo = ['searchTitle' => 'Unser Haus in Köln', 'description' => 'Zimmer & Garten', 'socialTitle' => '', 'socialDescription' => '', 'isIndexed' => true, 'image' => $noImage];

        self::assertEquals(['searchTitle' => '', 'description' => '', 'socialTitle' => '', 'socialDescription' => '', 'isIndexed' => true, 'image' => $noImage], $this->succeed('website.pages.get', ['pageId' => $page])['seo']);
        $this->succeed('website.revisions.save', [...$save(1), 'seo' => $seo]);
        $this->succeed('website.revisions.save', $save(2));
        self::assertEquals($seo, $this->succeed('website.pages.get', ['pageId' => $page])['seo']);
        self::assertSame(
            ['/seo/searchTitle', '/seo/description'],
            self::pointers($this->respond('website.revisions.save', [...$save(3), 'seo' => ['searchTitle' => "zwei\nZeilen", 'description' => str_repeat('x', 501)] + $seo])),
        );
        $this->succeed('website.revisions.publish', ['pageId' => $page, 'revision' => 3]);

        $path = '/'.self::SLUG_PREFIX.'haus';
        self::assertStringNotContainsString('canonical', $this->get($path)->body, 'There is no main address yet.');
        $this->setMainAddress();
        $html = $this->get($path, ['host' => 'evil.example'])->body;
        self::assertStringContainsString('<title>Unser Haus in Köln</title>', $html);
        self::assertStringContainsString('<meta name="description" content="Zimmer &amp; Garten">', $html);
        self::assertStringContainsString('<link rel="canonical" href="'.self::MAIN_ADDRESS.$path.'">', $html);
        self::assertStringNotContainsString('evil.example', $html);
        self::assertStringNotContainsString('canonical', $this->get($path, ['cookie' => $this->cookie], 'view=preview')->body);
    }

    public function testTheSitemapListsPublishedIndexablePages(): void
    {
        $home = $this->storePage('start', []);
        $this->storePage('haus', []);
        $this->storePage('entwurf', [], isPublished: false);
        $hidden = $this->storePage('intern', []);
        self::assertNull($this->store->insertRevision(self::revision($hidden, 2, [], new Seo(isIndexed: false))));
        self::assertNull($this->store->publish($hidden, 2));
        self::assertNull($this->store->selectHomepage($home));

        self::assertSame("User-agent: *\nDisallow:\n", $this->get('/robots.txt')->body);
        self::assertSame(404, $this->get('/sitemap.xml')->status);
        $this->setMainAddress();

        $robots = $this->get('/robots.txt', ['host' => 'evil.example']);
        self::assertSame([200, 'text/plain; charset=utf-8'], [$robots->status, $robots->header('Content-Type')]);
        self::assertStringEndsWith("\nSitemap: ".self::MAIN_ADDRESS."/sitemap.xml\n", $robots->body);
        $sitemap = $this->get('/sitemap.xml', ['host' => 'evil.example']);
        self::assertSame([200, 'application/xml; charset=utf-8'], [$sitemap->status, $sitemap->header('Content-Type')]);
        $document = new \SimpleXMLElement($sitemap->body);
        $addresses = [];
        foreach ($document->url as $url) {
            $addresses[(string) $url->loc] = (string) $url->lastmod;
        }
        self::assertSame('2026-12-29T12:00:00+00:00', $addresses[self::MAIN_ADDRESS.'/'] ?? null);
        self::assertArrayHasKey(self::MAIN_ADDRESS.'/'.self::SLUG_PREFIX.'haus', $addresses);
        foreach (['start', 'entwurf', 'intern'] as $name) {
            self::assertArrayNotHasKey(self::MAIN_ADDRESS.'/'.self::SLUG_PREFIX.$name, $addresses);
        }
        self::assertStringContainsString('<meta name="robots" content="noindex">', $this->get('/'.self::SLUG_PREFIX.'intern')->body);
    }

    public function testTheSiteNeedsThePermissionToPublish(): void
    {
        $page = $this->storePage('haus', []);
        $draft = $this->storePage('entwurf', [], isPublished: false);

        foreach ([Principal::anonymous(), Principal::user(TestUserReference::of('editor'), ['website.edit'])] as $principal) {
            $facade = $this->facade($principal);
            self::assertInstanceOf(NavigationDenied::class, $facade->navigation());
            self::assertInstanceOf(SaveNavigationDenied::class, $facade->saveNavigation([]));
            self::assertInstanceOf(SettingsDenied::class, $facade->settings());
            self::assertInstanceOf(SaveSettingsDenied::class, $facade->saveSettings(new SiteSettingsView($page, null)));
            self::assertInstanceOf(ChangeSlugDenied::class, $facade->changeSlug($page, self::SLUG_PREFIX.'neu'));
        }
        self::assertInstanceOf(ChangeSlugDenied::class, $this->facade(Principal::anonymous())->changeSlug($draft, self::SLUG_PREFIX.'neu'));
        self::assertNull($this->facade(Principal::user(TestUserReference::of('editor'), ['website.edit']))->changeSlug($draft, self::SLUG_PREFIX.'neu'));
        self::assertNull($this->facade(Principal::user(TestUserReference::of('publisher'), ['website.edit', 'website.publish']))->changeSlug($page, self::SLUG_PREFIX.'heim'));
    }

    private function setMainAddress(): void
    {
        self::assertNull(new ConfigurationStore($this->data->path.'/config')->write('instance', ['origins' => [self::MAIN_ADDRESS]]));
    }

    private function facade(Principal $principal): WebsiteFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);

        return new WebsiteFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->data->path, new FixedUpcomingEvents(), MailFixtures::mailer(ConfigurationFixtures::paths(dirname(__DIR__, 4), $this->data->path, InstallationPaths::DEVELOPMENT_RELEASE), new RecordingTransport()));
    }

    /**
     * @param array<string, mixed> $body
     *
     * @return array<mixed>
     */
    private function succeed(string $operation, array $body): array
    {
        $response = $this->respond($operation, $body);
        self::assertSame(200, $response->status, $response->body);

        return self::decoded($response);
    }

    /**
     * @param array<string, mixed> $body
     */
    private function refusal(string $operation, array $body): ?WebsiteErrorCode
    {
        $response = $this->respond($operation, $body);
        self::assertSame(422, $response->status, $response->body);
        $code = self::decoded($response)['code'] ?? null;

        return is_int($code) ? WebsiteErrorCode::tryFrom($code) : null;
    }

    /**
     * @param array<string, mixed> $body
     */
    private function respond(string $operation, array $body): Response
    {
        $response = $this->kernel()->respondToApi(new Request(
            'POST',
            '/api/v1/'.$operation,
            ['content-type' => 'application/json', 'host' => 'kcms.test', 'origin' => 'https://kcms.test', 'cookie' => $this->cookie],
            json_encode((object) $body, JSON_THROW_ON_ERROR),
        ));
        ApiSpecification::bundled()->assertResponseMatches('v1/'.$operation, $response);

        return $response;
    }

    /**
     * @return list<mixed>
     */
    private static function pointers(Response $response): array
    {
        self::assertSame(400, $response->status, $response->body);
        $errors = self::decoded($response)['errors'] ?? null;
        self::assertIsArray($errors);

        return array_column($errors, 'pointer');
    }

    /**
     * @return array<mixed>
     */
    private static function decoded(Response $response): array
    {
        $body = json_decode($response->body, true, flags: JSON_THROW_ON_ERROR);
        self::assertIsArray($body);

        return $body;
    }
}
