<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Rendering;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Tests\Unit\Core\Rendering\Fixtures\LinkState;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class HtmlRendererTest extends TestCase
{
    private TemporaryDirectory $cache;

    protected function setUp(): void
    {
        $this->cache = new TemporaryDirectory();
    }

    protected function tearDown(): void
    {
        $this->cache->remove();
    }

    public function testValuesAreEscapedForTheirPlace(): void
    {
        $html = (string) $this->rendered(new LinkState('" onclick="x', '<script>alert(1)</script>', null));

        self::assertStringNotContainsString('<script', $html);
        self::assertStringContainsString('&lt;script&gt;alert(1)&lt;/script&gt;', $html);
        self::assertStringNotContainsString('" onclick', $html);
    }

    public function testAnAddressThatRunsAScriptIsRemoved(): void
    {
        self::assertStringNotContainsString('javascript:', (string) $this->rendered(new LinkState('javascript:alert(1)', 'Link', null)));
    }

    public function testRenderedHtmlIsNotEscapedAgain(): void
    {
        $inner = $this->rendered(new LinkState('/a', 'A & B', null));

        self::assertStringContainsString('<b><a href="/a">A &amp; B</a>', (string) $this->rendered(new LinkState('/b', 'B', $inner)));
    }

    public function testFailuresAreReturned(): void
    {
        self::assertSame(RenderHtmlFailure::TemplateMissing, $this->renderer()->render('missing.latte', new LinkState('/', '', null)));
        self::assertSame(RenderHtmlFailure::TemplateInvalid, $this->renderer()->render('broken.latte', new LinkState('/', '', null)));
    }

    private function rendered(LinkState $state): Html
    {
        $html = $this->renderer()->render('link.latte', $state);
        self::assertNotInstanceOf(RenderHtmlFailure::class, $html);

        return $html;
    }

    private function renderer(): HtmlRenderer
    {
        return new HtmlRenderer($this->cache->path, __DIR__.'/Fixtures/templates', new NullLogger());
    }
}
