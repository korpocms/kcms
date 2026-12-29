<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Rendering;

use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class MarkdownRendererTest extends TestCase
{
    #[DataProvider('texts')]
    public function testItRendersTheSubset(string $markdown, string $html): void
    {
        self::assertSame($html, trim((string) new MarkdownRenderer()->render($markdown)));
    }

    /**
     * @return iterable<string, array{string, string}>
     */
    public static function texts(): iterable
    {
        yield 'paragraphs' => ["Eins\n\nZwei", "<p>Eins</p>\n<p>Zwei</p>"];

        yield 'line break' => ["Eins\nZwei", "<p>Eins<br>\nZwei</p>"];

        yield 'emphasis' => ['**fett** und _kursiv_', '<p><strong>fett</strong> und <em>kursiv</em></p>'];

        yield 'link' => ['[Haus](/haus)', '<p><a href="/haus">Haus</a></p>'];

        yield 'list' => ["- A\n- B", "<ul>\n<li>A</li>\n<li>B</li>\n</ul>"];

        yield 'numbered list' => ["1. A\n2. B", "<ol>\n<li>A</li>\n<li>B</li>\n</ol>"];

        yield 'quote' => ['> Wort', "<blockquote>\n<p>Wort</p>\n</blockquote>"];

        yield 'heading below those of the page' => ['# Oben', '<h3>Oben</h3>'];

        yield 'lowest heading' => ['###### Unten', '<h6>Unten</h6>'];

        yield 'raw block' => ['<script>alert(1)</script>', '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>'];

        yield 'raw inline' => ['a <b onclick="x">b</b>', '<p>a &lt;b onclick=&quot;x&quot;&gt;b&lt;/b&gt;</p>'];

        yield 'unsafe link' => ['[x](javascript:alert(1))', '<p><a>x</a></p>'];

        yield 'unsafe autolink' => ['<javascript:alert(1)>', '<p><a>javascript:alert(1)</a></p>'];

        yield 'image' => ['![Bild](/a.png)', '<p>!<a href="/a.png">Bild</a></p>'];

        yield 'indented text' => ['    eingerückt', '<p>eingerückt</p>'];

        yield 'code' => ['`x`', '<p>`x`</p>'];

        yield 'invalid UTF-8' => ["a\xFFb", '<p>a?b</p>'];

        yield 'nothing' => ['', ''];
    }
}
