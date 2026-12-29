<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Presentation;

use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\PageContent;
use Kcms\Features\Website\Domain\PublicApi\PageImage;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockContext;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderBlockFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\SiteViews;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Latte\Engine;
use Latte\Feature;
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
    }

    public function testABlockOfAnUnknownTypeIsLeftOut(): void
    {
        $html = $this->page(null, [self::block('publisher/gallery/v1', ['text' => 'Verborgen']), self::block('core/text/v1', ['text' => 'Sichtbar'])]);

        self::assertStringContainsString('Sichtbar', $html);
        self::assertStringNotContainsString('Verborgen', $html);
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

        self::assertStringContainsString('<h3>Karte</h3>', $this->page(null, [self::block('core/image-cards/v1', ['title' => 'Karten', 'cards' => $cards])]));
        $untitled = $this->page(null, [self::block('core/image-cards/v1', ['cards' => $cards])]);
        self::assertStringContainsString('<h2 class="card-title">Karte</h2>', $untitled);
        self::assertStringContainsString('<strong>Fett</strong>', $untitled);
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
    private function page(?string $siteName, array $blocks): string
    {
        $html = $this->views($siteName)->renderPage(new PageContent('ueber-uns', false, 'Über <uns>', $blocks, [
            'i1' => PageImage::of(new MediaImage('i1', 'Haus.jpg', 'image/jpeg', 1600, 900, 1, 'a1', new \DateTimeImmutable('2026-12-29'))),
        ], ['p1' => '/ueber-uns']));
        self::assertNotInstanceOf(RenderPageFailure::class, $html);

        return (string) $html;
    }

    private function views(?string $siteName): SiteViews
    {
        return new SiteViews($this->renderer(), $this->blocks(), new NullLogger(), $siteName);
    }

    private function blocks(): BlockViews
    {
        return new BlockViews($this->renderer(), new MarkdownRenderer());
    }

    private function renderer(): HtmlRenderer
    {
        return new HtmlRenderer($this->cache->path, (string) realpath(self::SOURCE), new NullLogger());
    }

    /**
     * @return array<string, mixed>
     */
    private static function image(string $id, string $alt): array
    {
        return ['id' => $id, 'alt' => $alt, 'isDecorative' => false];
    }

    /**
     * @param array<string, mixed> $values
     */
    private static function block(string $type, array $values): PageBlock
    {
        return new PageBlock('b1', $type, new BlockValues($values));
    }
}
