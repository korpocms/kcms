<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Presentation;

use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Features\Website\Domain\Extensions\UpcomingEvent;
use Kcms\Features\Website\Domain\Extensions\UpcomingEventsFailure;
use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\ImageValue;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\PageContent;
use Kcms\Features\Website\Domain\PublicApi\PageImage;
use Kcms\Features\Website\Domain\PublicApi\PageSeo;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockContext;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderBlockFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPreviewFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\SiteViews;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Website\Fakes\BlockViewsFixture;
use Kcms\Tests\Unit\Features\Website\Fakes\FixedUpcomingEvents;
use Latte\Engine;
use Latte\Feature;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The templates of the public pages with sample states (ADR 028).
 *
 * @internal
 *
 * @coversNothing
 */
final class SiteViewsTest extends TestCase
{
    private const string SOURCE = __DIR__.'/../../../../../src';

    private TemporaryDirectory $cache;

    protected function setUp(): void
    {
        $this->cache = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->cache->remove();
    }

    public function testEveryTemplateCompiles(): void
    {
        $templates = glob(self::SOURCE.'/'.SiteViews::TEMPLATES.'*.latte') ?: [];
        self::assertNotSame([], $templates);
        $engine = new Engine()->setFeature(Feature::StrictTypes)->setFeature(Feature::StrictParsing);
        foreach ($templates as $template) {
            self::assertStringContainsString('class Template_', $engine->compile($template), $template);
        }
    }

    public function testEveryBlockTypeOfTheCatalogHasAView(): void
    {
        foreach (new BlockCatalog()->definitions() as $definition) {
            self::assertNotInstanceOf(RenderBlockFailure::class, $this->blocks()->render(self::block($definition->type, []), new BlockContext()), $definition->type);
        }
    }

    public function testAPageShowsItsBlocksInsideTheLayout(): void
    {
        $html = $this->page('K.St.V. "Rhenania" & <Freunde>', [
            self::block('core/text/v1', ['title' => 'Wer wir <sind>', 'text' => "Ein **Bund**.\n\n<script>alert(1)</script>"]),
            self::block('core/text/v1', ['text' => 'Ohne Titel']),
        ]);

        self::assertStringStartsWith('<!doctype html>', $html);
        self::assertStringContainsString('<title>Über &lt;uns&gt; – K.St.V. "Rhenania" &amp; &lt;Freunde&gt;</title>', $html);
        self::assertStringContainsString('<h1>Über &lt;uns&gt;</h1>', $html);
        self::assertStringContainsString('<h2>Wer wir &lt;sind&gt;</h2>', $html);
        self::assertStringContainsString('<p>Ein <strong>Bund</strong>.</p>', $html);
        self::assertStringContainsString('<p>Ohne Titel</p>', $html);
        self::assertSame(1, substr_count($html, '<h2'));
        self::assertStringNotContainsString('<script', $html);
        self::assertStringNotContainsString('noindex', $html);
    }

    public function testAnUnnamedSiteShowsOnlyThePageTitle(): void
    {
        $html = $this->page(null, []);

        self::assertStringContainsString('<title>Über &lt;uns&gt;</title>', $html);
        self::assertStringContainsString('<a href="/">Startseite</a>', $html);
        self::assertStringNotContainsString('og:site_name', $html);
    }

    public function testEveryDocumentLeadsToTheLogin(): void
    {
        $notFound = $this->views(null)->renderNotFound(null);
        self::assertNotInstanceOf(RenderNotFoundFailure::class, $notFound);

        // Also without a navigation.
        foreach ([$this->page(null, []), (string) $notFound] as $html) {
            self::assertStringContainsString('<a class="button" href="/app/login">Login</a>', $html);
            self::assertStringNotContainsString('<nav', $html);
        }
    }

    public function testEveryDocumentShowsTheColoursOfTheInstallation(): void
    {
        $notFound = $this->views(null)->renderNotFound(null);
        self::assertNotInstanceOf(RenderNotFoundFailure::class, $notFound);

        foreach ([$this->page(null, []), (string) $notFound] as $html) {
            // The tokens read the theme, and the page the tokens.
            self::assertSame(1, preg_match('~/content/appearance/theme\.css.*/app/public-site\.css.*/content/website/public\.css~s', $html));
        }
    }

    public function testSharedLinksFallBackToTheTextsOfTheSearch(): void
    {
        $views = new SiteViews($this->renderer(), $this->blocks(), new NullLogger(), 'Rhenania', 'https://verein.example');
        $head = static function (PageSeo $seo, bool $isHomepage = false) use ($views): string {
            $html = $views->renderPage(new PageContent('haus', $isHomepage, 'Haus', [], seo: $seo));
            self::assertNotInstanceOf(RenderPageFailure::class, $html);

            return (string) $html;
        };

        $plain = $head(new PageSeo(), isHomepage: true);
        self::assertStringContainsString('<title>Haus – Rhenania</title>', $plain);
        self::assertStringContainsString('<meta property="og:title" content="Haus">', $plain);
        self::assertStringContainsString('<link rel="canonical" href="https://verein.example/">', $plain);
        self::assertStringContainsString('<meta property="og:site_name" content="Rhenania">', $plain);
        self::assertStringNotContainsString('description', $plain);

        $search = $head(new PageSeo('Suchtitel', 'Suchtext'));
        self::assertStringContainsString('<title>Suchtitel</title>', $search);
        self::assertStringContainsString('<h1>Haus</h1>', $search);
        self::assertStringContainsString('<meta property="og:title" content="Suchtitel">', $search);
        self::assertStringContainsString('<meta property="og:description" content="Suchtext">', $search);

        $social = $head(new PageSeo('Suchtitel', 'Suchtext', 'Teilen', 'Komm "vorbei"', isIndexed: false));
        self::assertStringContainsString('<meta name="description" content="Suchtext">', $social);
        self::assertStringContainsString('<meta property="og:title" content="Teilen">', $social);
        self::assertStringContainsString('<meta property="og:description" content="Komm &quot;vorbei&quot;">', $social);
        self::assertStringContainsString('<meta property="og:url" content="https://verein.example/haus">', $social);
        self::assertStringContainsString('<meta name="robots" content="noindex">', $social);
    }

    public function testSharedLinksShowTheirImageWithAnAbsoluteAddress(): void
    {
        $page = new PageContent('haus', false, 'Haus', [], [
            'i1' => PageImage::of(new MediaImage('i1', 'Haus.jpg', 'image/jpeg', 1600, 900, 1, 'a1', new \DateTimeImmutable('2026-12-29'))),
        ], seo: new PageSeo(image: new ImageValue('i1', 'Das Haus', false)));
        $head = function (?string $mainAddress) use ($page): string {
            $html = new SiteViews($this->renderer(), $this->blocks(), new NullLogger(), null, $mainAddress)->renderPage($page);
            self::assertNotInstanceOf(RenderPageFailure::class, $html);

            return (string) $html;
        };

        self::assertStringContainsString('<meta property="og:image" content="https://verein.example/content/website/media/i1">', $head('https://verein.example'));
        self::assertStringContainsString('<meta property="og:image:alt" content="Das Haus">', $head('https://verein.example'));
        self::assertStringNotContainsString('og:image', $head(null));
    }

    public function testABlockOfAnUnknownTypeIsLeftOut(): void
    {
        $html = $this->page(null, [self::block('publisher/gallery/v1', ['text' => 'Verborgen']), self::block('core/text/v1', ['text' => 'Sichtbar'])]);

        self::assertStringContainsString('Sichtbar', $html);
        self::assertStringNotContainsString('Verborgen', $html);
    }

    /**
     * @param list<null|string> $backgrounds null for a block stored before the field existed
     * @param list<string>      $tones
     */
    #[DataProvider('backgrounds')]
    public function testABlockLiesOnTheBackgroundItsAuthorChose(array $backgrounds, array $tones): void
    {
        $html = $this->page(null, array_map(
            static fn (?string $background): PageBlock => self::block('core/text/v1', ['text' => 'Text'] + (null === $background ? [] : ['background' => $background])),
            $backgrounds,
        ));

        self::assertSame($tones, self::tones($html));
    }

    /**
     * @return iterable<string, array{list<null|string>, list<string>}>
     */
    public static function backgrounds(): iterable
    {
        yield 'automatic alternates' => [['automatic', 'automatic', 'automatic'], ['light', 'tinted', 'light']];

        yield 'missing or unknown is automatic' => [[null, null, 'red'], ['light', 'tinted', 'light']];

        yield 'chosen stays' => [['tinted', 'tinted', 'primary', 'light'], ['tinted', 'tinted', 'primary', 'light']];

        yield 'automatic differs from the block above' => [['tinted', 'automatic', 'light', 'automatic', 'primary', 'automatic'], ['tinted', 'light', 'light', 'tinted', 'primary', 'light']];
    }

    public function testABlockWithoutOutputHasNoBackground(): void
    {
        $text = self::block('core/text/v1', ['text' => 'Text']);

        // The contact block has no form, and this release does not know the gallery.
        $html = $this->page(null, [$text, self::block('core/contact/v1', []), self::block('publisher/gallery/v1', []), $text]);

        self::assertSame(['light', 'tinted'], self::tones($html));
    }

    public function testAHeroAtTheStartHasTheHeadingOfThePage(): void
    {
        $hero = self::block('core/hero/v1', ['title' => 'Willkommen']);
        $text = self::block('core/text/v1', ['title' => 'Text', 'text' => 'Text']);

        $first = $this->page(null, [$hero, $text, $hero]);
        self::assertStringContainsString('<h1>Willkommen</h1>', $first);
        self::assertStringContainsString('<h2>Willkommen</h2>', $first);
        $second = $this->page(null, [$text, $hero]);
        self::assertStringContainsString('<h1>Über &lt;uns&gt;</h1>', $second);
        foreach ([$first, $second] as $html) {
            self::assertSame(1, substr_count($html, '<h1'));
        }
    }

    public function testAHeroAtTheStartLeavesTheTitleOfTheDocument(): void
    {
        $blocks = [self::block('core/hero/v1', ['title' => 'Willkommen'])];
        foreach (['' => 'Haus – Rhenania', 'Studentenhaus in Bonn' => 'Studentenhaus in Bonn'] as $searchTitle => $expected) {
            $html = $this->views('Rhenania')->renderPage(new PageContent('haus', false, 'Haus', $blocks, seo: new PageSeo($searchTitle)));
            self::assertNotInstanceOf(RenderPageFailure::class, $html);
            self::assertStringContainsString("<title>{$expected}</title>", (string) $html);
            self::assertStringContainsString('<h1>Willkommen</h1>', (string) $html);
            self::assertSame(1, substr_count((string) $html, '<h1'));
        }
    }

    public function testAHeroShowsItsButtonsAndImage(): void
    {
        $html = $this->page(null, [self::block('core/hero/v1', [
            'layout' => 'imageRight',
            'title' => 'Willkommen',
            'primaryLink' => ['label' => 'Über uns', 'pageId' => 'p1', 'url' => null],
            'secondaryLink' => ['label' => 'Entwurf', 'pageId' => 'p2', 'url' => null],
            'image' => self::image('i1', 'Das "Haus"'),
        ])]);

        self::assertStringContainsString('hero-image-right', $html);
        self::assertStringContainsString('<a class="button" href="/ueber-uns">Über uns</a>', $html);
        self::assertStringNotContainsString('Entwurf', $html);
        self::assertStringContainsString('src="/content/website/media/i1" srcset="/content/website/media/i1/small 480w, /content/website/media/i1/medium 960w, /content/website/media/i1/large 1600w"', $html);
        self::assertStringContainsString('width="1600" height="900" alt="Das &quot;Haus&quot;" loading="eager"', $html);
    }

    public function testImagesBelowTheFirstBlockLoadLazily(): void
    {
        $gallery = self::block('core/gallery/v1', ['images' => [
            ['image' => self::image('i1', 'Haus')],
            ['image' => ['id' => 'i1', 'alt' => 'Schmuck', 'isDecorative' => true]],
            ['image' => self::image('gone', 'Gelöscht')],
        ]]);
        $html = $this->page(null, [$gallery, $gallery]);

        self::assertSame([2, 2], [substr_count($html, 'loading="eager"'), substr_count($html, 'loading="lazy"')]);
        self::assertStringContainsString('gallery-two', $html);
        self::assertStringContainsString('alt=""', $html);
        self::assertStringNotContainsString('Schmuck', $html);
        self::assertStringNotContainsString('Gelöscht', $html);
    }

    public function testTheTitlesOfCardsFollowTheHeadingOfTheirBlock(): void
    {
        $cards = [['image' => self::image('i1', 'Haus'), 'title' => 'Karte', 'text' => '**Fett**']];

        self::assertStringContainsString('<h3 class="entry-title">Karte</h3>', $this->page(null, [self::block('core/image-cards/v1', ['title' => 'Karten', 'cards' => $cards])]));
        $untitled = $this->page(null, [self::block('core/image-cards/v1', ['cards' => $cards])]);
        self::assertStringContainsString('<h2 class="entry-title">Karte</h2>', $untitled);
        self::assertStringContainsString('<strong>Fett</strong>', $untitled);
    }

    public function testTheEventsBlockShowsTheNextDates(): void
    {
        $block = self::block('core/events/v1', ['title' => 'Termine', 'text' => 'Gäste sind **willkommen**.', 'count' => 2]);
        $html = $this->page(null, [$block], new FixedUpcomingEvents([
            self::event('Kneipe <laut>', 'Kneipsaal', 'Hauptstraße 1'),
            self::event('Vortrag', '', '', isCancelled: true),
            self::event('Zu viel', '', ''),
        ]));

        self::assertStringContainsString('<h2>Termine</h2>', $html);
        self::assertStringContainsString('<strong>willkommen</strong>', $html);
        self::assertStringContainsString('Kneipe &lt;laut&gt;', $html);
        self::assertStringContainsString('<time class="event-when" datetime="2027-01-16T20:15+01:00">Sa, 16.01.2027, 20 Uhr c.t. bis 23 Uhr</time>', $html);
        self::assertStringContainsString('<p class="event-place">Kneipsaal, Hauptstraße 1</p>', $html);
        self::assertSame(1, substr_count($html, 'event-place'), 'No line for an unknown place.');
        self::assertSame(1, substr_count($html, 'abgesagt'));
        self::assertStringNotContainsString('Zu viel', $html);
    }

    public function testTheEventsBlockSaysWhenNothingIsPlanned(): void
    {
        $html = $this->page(null, [self::block('core/events/v1', ['count' => 5])]);

        self::assertStringContainsString('Zurzeit sind keine Veranstaltungen geplant.', $html);
        self::assertStringNotContainsString('<h2', $html);
        self::assertStringNotContainsString('<ul', $html);
    }

    public function testAFailingEventSourceLeavesOutOnlyItsBlock(): void
    {
        $blocks = [self::block('core/events/v1', ['title' => 'Termine', 'count' => 5]), self::block('core/text/v1', ['text' => 'Sichtbar'])];
        $source = new FixedUpcomingEvents(UpcomingEventsFailure::Failed);

        $html = $this->page(null, $blocks, $source);
        self::assertStringContainsString('Sichtbar', $html);
        self::assertStringNotContainsString('Termine', $html);

        $preview = $this->views(null, $source)->renderPreview(new PageContent('ueber-uns', false, 'Über uns', $blocks));
        self::assertNotInstanceOf(RenderPreviewFailure::class, $preview);
        self::assertStringContainsString('Dieser Baustein kann nicht angezeigt werden.', (string) $preview);
    }

    public function testNotFoundOffersTheLoginOnlyWithAnAddress(): void
    {
        $visitor = $this->views(null)->renderNotFound('/app/login?next=%2Fhaus');
        $member = $this->views(null)->renderNotFound(null);
        self::assertNotInstanceOf(RenderNotFoundFailure::class, $visitor);
        self::assertNotInstanceOf(RenderNotFoundFailure::class, $member);

        self::assertStringContainsString('href="/app/login?next=%2Fhaus"', (string) $visitor);
        foreach ([(string) $visitor, (string) $member] as $html) {
            self::assertStringContainsString('<h1>Seite nicht gefunden</h1>', $html);
            self::assertStringContainsString('<meta name="robots" content="noindex">', $html);
        }
        self::assertStringNotContainsString('Anmelden', (string) $member);
        self::assertStringNotContainsString('Mitglieder', (string) $member);
    }

    /**
     * @param list<PageBlock> $blocks
     */
    private function page(?string $siteName, array $blocks, FixedUpcomingEvents $events = new FixedUpcomingEvents()): string
    {
        $html = $this->views($siteName, $events)->renderPage(new PageContent('ueber-uns', false, 'Über <uns>', $blocks, [
            'i1' => PageImage::of(new MediaImage('i1', 'Haus.jpg', 'image/jpeg', 1600, 900, 1, 'a1', new \DateTimeImmutable('2026-12-29'))),
        ], ['p1' => '/ueber-uns']));
        self::assertNotInstanceOf(RenderPageFailure::class, $html);

        return (string) $html;
    }

    private function views(?string $siteName, FixedUpcomingEvents $events = new FixedUpcomingEvents()): SiteViews
    {
        return new SiteViews($this->renderer(), $this->blocks($events), new NullLogger(), $siteName);
    }

    private function blocks(FixedUpcomingEvents $events = new FixedUpcomingEvents()): BlockViews
    {
        return BlockViewsFixture::create($this->renderer(), $events);
    }

    private function renderer(): HtmlRenderer
    {
        return new HtmlRenderer($this->cache->path, (string) realpath(self::SOURCE), new NullLogger());
    }

    private static function event(string $title, string $locationName, string $address, bool $isCancelled = false): UpcomingEvent
    {
        return new UpcomingEvent($title, new \DateTimeImmutable('2027-01-16T19:15:00Z'), new \DateTimeImmutable('2027-01-16T22:00:00Z'), false, $locationName, $address, $isCancelled);
    }

    /**
     * @return array<string, mixed>
     */
    private static function image(string $id, string $alt): array
    {
        return ['id' => $id, 'alt' => $alt, 'isDecorative' => false];
    }

    /**
     * @return list<string> the backgrounds of the blocks from top to bottom
     */
    private static function tones(string $html): array
    {
        preg_match_all('/<div class="band band-([a-z]+)">/', $html, $matches);

        return $matches[1];
    }

    /**
     * @param array<string, mixed> $values
     */
    private static function block(string $type, array $values): PageBlock
    {
        return new PageBlock('b1', $type, new BlockValues($values));
    }
}
