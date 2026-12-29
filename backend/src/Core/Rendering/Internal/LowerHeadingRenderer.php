<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use League\CommonMark\Extension\CommonMark\Node\Block\Heading;
use League\CommonMark\Node\Node;
use League\CommonMark\Renderer\ChildNodeRendererInterface;
use League\CommonMark\Renderer\NodeRendererInterface;
use League\CommonMark\Util\HtmlElement;

/**
 * Renders headings two levels lower than written: the page has the first
 * level and its blocks the second, so "#" in a text becomes an h3.
 */
final readonly class LowerHeadingRenderer implements NodeRendererInterface
{
    private const int LEVELS_ABOVE = 2;

    private const int LOWEST = 6;

    public function render(Node $node, ChildNodeRendererInterface $childRenderer): HtmlElement
    {
        if (!$node instanceof Heading) {
            throw new Unrecoverable('MarkdownSubset registers this renderer for headings only');
        }

        return new HtmlElement('h'.min(self::LOWEST, $node->getLevel() + self::LEVELS_ABOVE), [], $childRenderer->renderNodes($node->children()));
    }
}
