<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Presentation;

use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Features\Website\Domain\Internal\BlockCatalog;
use Kcms\Features\Website\Domain\Model\ChoiceField;
use Kcms\Features\Website\Domain\Model\ListField;
use Kcms\Features\Website\Domain\Model\MediaImage;
use Kcms\Features\Website\Domain\PublicApi\BlockValues;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\PageImage;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockContext;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderBlockFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use Kcms\Tests\Unit\Features\Website\Fakes\BlockViewsFixture;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The blocks that show what an author typed: features, checklist,
 * timeline, statistics, quotes, and frequent questions.
 *
 * @internal
 *
 * @coversNothing
 */
final class ContentBlocksTest extends TestCase
{
    private const string HOSTILE = '"><script>x</script>';

    private TemporaryDirectory $cache;

    protected function setUp(): void
    {
        $this->cache = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->cache->remove();
    }

    public function testEveryTypeOfTheCatalogHasAView(): void
    {
        foreach (new BlockCatalog()->definitions() as $definition) {
            // The contact block without a form is empty, but renders.
            $this->render($definition->type, []);
        }
        self::assertCount(13, new BlockCatalog()->definitions());
    }

    /**
     * @param array<string, mixed> $entry
     */
    #[DataProvider('lists')]
    public function testValuesAreEscaped(string $type, string $list, array $entry, string $element): void
    {
        $html = $this->render($type, ['title' => self::HOSTILE, 'text' => self::HOSTILE, $list => [$entry]]);

        self::assertStringNotContainsString('<script', $html);
        self::assertStringContainsString($element, $html);
        self::assertGreaterThan(count($entry), substr_count($html, '&lt;script'));
    }

    /**
     * @param array<string, mixed> $entry
     */
    #[DataProvider('lists')]
    public function testEveryEntryIsShown(string $type, string $list, array $entry, string $element): void
    {
        foreach ([1, 3] as $count) {
            self::assertSame($count, substr_count($this->render($type, [$list => array_fill(0, $count, $entry)]), $element));
        }
    }

    /**
     * @return iterable<string, array{string, string, array<string, mixed>, string}>
     */
    public static function lists(): iterable
    {
        yield 'features' => ['core/features/v1', 'features', ['icon' => self::HOSTILE, 'title' => self::HOSTILE, 'text' => self::HOSTILE], '<li class="feature">'];

        yield 'checklist' => ['core/checklist/v1', 'points', ['point' => self::HOSTILE], '<li>'];

        yield 'timeline' => ['core/timeline/v1', 'entries', ['date' => self::HOSTILE, 'title' => self::HOSTILE, 'text' => self::HOSTILE], '<li>'];

        yield 'statistics' => ['core/statistics/v1', 'statistics', ['number' => self::HOSTILE, 'label' => self::HOSTILE], '<dd>'];

        yield 'quotes' => ['core/quotes/v1', 'quotes', ['quote' => self::HOSTILE, 'name' => self::HOSTILE, 'position' => self::HOSTILE], '<blockquote'];

        yield 'faq' => ['core/faq/v1', 'entries', ['question' => self::HOSTILE, 'answer' => self::HOSTILE], '<details>'];
    }

    public function testEveryIconOfTheCatalogIsDrawnAsDecoration(): void
    {
        $list = array_find(new BlockCatalog()->definition('core/features/v1')->fields ?? [], static fn (object $field): bool => $field instanceof ListField);
        self::assertInstanceOf(ListField::class, $list);
        $icons = array_find($list->fields, static fn (object $field): bool => $field instanceof ChoiceField);
        self::assertInstanceOf(ChoiceField::class, $icons);

        $drawings = [];
        foreach ($icons->options as $option) {
            $html = $this->render('core/features/v1', ['features' => [['icon' => $option->value, 'title' => 'Titel']]]);
            self::assertSame(1, preg_match('~<svg[^>]* aria-hidden="true"[^>]*>(.*)</svg>~s', $html, $matches), $option->value);
            self::assertStringContainsString(' d="', $matches[1], $option->value);
            $drawings[] = trim($matches[1]);
        }
        self::assertSame($drawings, array_unique($drawings));
        self::assertSame(count($drawings), count(array_unique(array_column($icons->options, 'label'))));
    }

    public function testFeaturesFollowTheirLayoutAndHeading(): void
    {
        $features = ['features' => [['icon' => 'home', 'title' => 'Zimmer', 'text' => '**Günstig**']]];

        $below = $this->render('core/features/v1', ['layout' => 'cards', 'title' => 'Was uns ausmacht', ...$features]);
        self::assertStringContainsString('class="features features-cards"', $below);
        self::assertStringContainsString('<h3 class="entry-title">Zimmer</h3>', $below);
        self::assertStringContainsString('<strong>Günstig</strong>', $below);

        $alone = $this->render('core/features/v1', ['layout' => 'icons', ...$features]);
        self::assertStringContainsString('class="features features-icons"', $alone);
        self::assertStringContainsString('<h2 class="entry-title">Zimmer</h2>', $alone);
        self::assertStringNotContainsString('<h3', $alone);
    }

    public function testAChecklistCanHaveAButtonAndAnImage(): void
    {
        $values = ['points' => [['point' => 'Eins']], 'link' => ['label' => 'Mehr', 'pageId' => null, 'url' => 'https://verein.example'], 'image' => ['id' => 'i', 'alt' => 'Das Haus', 'isDecorative' => false]];

        $html = $this->render('core/checklist/v1', $values);
        self::assertStringContainsString('class="block image-text"', $html);
        self::assertStringContainsString('<a class="button" href="https://verein.example">Mehr</a>', $html);
        self::assertStringContainsString('alt="Das Haus"', $html);

        $plain = $this->render('core/checklist/v1', ['points' => $values['points']]);
        self::assertStringContainsString('<section class="block">', $plain);
        self::assertStringNotContainsString('<a ', $plain);
        self::assertStringNotContainsString('<img', $plain);
    }

    public function testAQuoteNamesItsPerson(): void
    {
        $quote = ['quote' => 'Eine gute Zeit.', 'name' => 'Max'];
        $html = $this->render('core/quotes/v1', ['quotes' => [$quote, [...$quote, 'position' => 'Kassenwart']]]);

        self::assertMatchesRegularExpression('~<figure[^>]*>\s*<blockquote[^>]*><p>Eine gute Zeit\.</p>\s*</blockquote>\s*<figcaption>~', $html);
        self::assertStringContainsString('<ul class="quotes" aria-label="Zitate" tabindex="0"', $html);
        self::assertSame(1, substr_count($html, 'quote-position'));
        self::assertStringContainsString('aria-label="Stimmen"', $this->render('core/quotes/v1', ['title' => 'Stimmen', 'quotes' => [$quote]]));
    }

    public function testAnswersOpenWithoutAScript(): void
    {
        $entries = ['title' => 'Fragen', 'entries' => [['question' => 'Was kostet ein Zimmer?', 'answer' => "Wenig.\n\n- 200 Euro"]]];

        $html = $this->render('core/faq/v1', $entries);
        self::assertMatchesRegularExpression('~<details>\s*<summary>\s*<h3 class="entry-title">Was kostet ein Zimmer\?</h3>~', $html);
        self::assertStringContainsString('<li>200 Euro</li>', $html);
        self::assertStringNotContainsString('<img', $html);
        self::assertStringContainsString('<img', $this->render('core/faq/v1', [...$entries, 'image' => ['id' => 'i', 'alt' => '', 'isDecorative' => true]]));
    }

    /**
     * @param array<string, mixed> $values
     */
    private function render(string $type, array $values): string
    {
        $renderer = new HtmlRenderer($this->cache->path, (string) realpath(__DIR__.'/../../../../../src'), new NullLogger());
        $html = BlockViewsFixture::create($renderer)->render(
            new PageBlock('b1', $type, new BlockValues($values)),
            new BlockContext(false, ['i' => PageImage::of(new MediaImage('i', 'Haus.jpg', 'image/jpeg', 1600, 900, 1, 'a1', new \DateTimeImmutable('2026-12-29')))], []),
        );
        self::assertNotInstanceOf(RenderBlockFailure::class, $html, $type);

        return (string) $html;
    }
}
