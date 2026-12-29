<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Pages\Presentation;

use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Features\Pages\Domain\Internal\BlockCatalog;
use Kcms\Features\Pages\Domain\PublicApi\BlockValues;
use Kcms\Features\Pages\Domain\PublicApi\PageBlock;
use Kcms\Features\Pages\Domain\PublicApi\PublishedPage;
use Kcms\Features\Pages\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Pages\Presentation\Html\ViewModels\RenderBlockFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\SiteViews;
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
            self::assertNotInstanceOf(RenderBlockFailure::class, $this->blocks()->render(self::block($definition->type, [])), $definition->type);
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
        $html = $this->views($siteName)->renderPage(new PublishedPage('ueber-uns', false, 'Über <uns>', $blocks));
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
     * @param array<string, mixed> $values
     */
    private static function block(string $type, array $values): PageBlock
    {
        return new PageBlock('b1', $type, new BlockValues($values));
    }
}
