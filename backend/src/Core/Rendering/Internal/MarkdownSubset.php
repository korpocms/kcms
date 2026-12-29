<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use League\CommonMark\Environment\EnvironmentBuilderInterface;
use League\CommonMark\Exception\AlreadyInitializedException;
use League\CommonMark\Extension\CommonMark\Delimiter\Processor\EmphasisDelimiterProcessor;
use League\CommonMark\Extension\CommonMark\Node\Block\BlockQuote;
use League\CommonMark\Extension\CommonMark\Node\Block\Heading;
use League\CommonMark\Extension\CommonMark\Node\Block\ListBlock;
use League\CommonMark\Extension\CommonMark\Node\Block\ListItem;
use League\CommonMark\Extension\CommonMark\Node\Inline\Emphasis;
use League\CommonMark\Extension\CommonMark\Node\Inline\Link;
use League\CommonMark\Extension\CommonMark\Node\Inline\Strong;
use League\CommonMark\Extension\CommonMark\Parser\Block\BlockQuoteStartParser;
use League\CommonMark\Extension\CommonMark\Parser\Block\HeadingStartParser;
use League\CommonMark\Extension\CommonMark\Parser\Block\ListBlockStartParser;
use League\CommonMark\Extension\CommonMark\Parser\Inline\AutolinkParser;
use League\CommonMark\Extension\CommonMark\Parser\Inline\CloseBracketParser;
use League\CommonMark\Extension\CommonMark\Parser\Inline\EscapableParser;
use League\CommonMark\Extension\CommonMark\Parser\Inline\OpenBracketParser;
use League\CommonMark\Extension\CommonMark\Renderer\Block\BlockQuoteRenderer;
use League\CommonMark\Extension\CommonMark\Renderer\Block\ListBlockRenderer;
use League\CommonMark\Extension\CommonMark\Renderer\Block\ListItemRenderer;
use League\CommonMark\Extension\CommonMark\Renderer\Inline\EmphasisRenderer;
use League\CommonMark\Extension\CommonMark\Renderer\Inline\LinkRenderer;
use League\CommonMark\Extension\CommonMark\Renderer\Inline\StrongRenderer;
use League\CommonMark\Extension\ConfigurableExtensionInterface;
use League\CommonMark\Node\Block\Document;
use League\CommonMark\Node\Block\Paragraph;
use League\CommonMark\Node\Inline\Newline;
use League\CommonMark\Node\Inline\Text;
use League\CommonMark\Parser\Inline\NewlineParser;
use League\CommonMark\Renderer\Block\DocumentRenderer;
use League\CommonMark\Renderer\Block\ParagraphRenderer;
use League\CommonMark\Renderer\Inline\NewlineRenderer;
use League\CommonMark\Renderer\Inline\TextRenderer;
use League\Config\ConfigurationBuilderInterface;
use Nette\Schema\Expect;

/**
 * The part of CommonMark that MarkdownRenderer supports. It has no parser
 * for raw HTML, images, code, and rules, so those stay the text they are;
 * an indented line therefore never turns into a code block.
 */
final readonly class MarkdownSubset implements ConfigurableExtensionInterface
{
    public function configureSchema(ConfigurationBuilderInterface $builder): void
    {
        // The parser of lists and the processor of emphasis read these
        // options, as the extension of CommonMark itself declares them.
        $builder->addSchema('commonmark', Expect::structure([
            'enable_strong' => Expect::bool(true),
            'enable_em' => Expect::bool(true),
            'unordered_list_markers' => Expect::listOf('string')->min(1)->default(['*', '+', '-'])->mergeDefaults(false),
        ]));
    }

    public function register(EnvironmentBuilderInterface $environment): void
    {
        try {
            $environment
                ->addBlockStartParser(new BlockQuoteStartParser(), 70)
                ->addBlockStartParser(new HeadingStartParser(), 60)
                ->addBlockStartParser(new ListBlockStartParser(), 10)
                ->addInlineParser(new NewlineParser(), 200)
                ->addInlineParser(new EscapableParser(), 80)
                ->addInlineParser(new AutolinkParser(), 50)
                ->addInlineParser(new CloseBracketParser(), 30)
                ->addInlineParser(new OpenBracketParser(), 20)
                ->addDelimiterProcessor(new EmphasisDelimiterProcessor('*'))
                ->addDelimiterProcessor(new EmphasisDelimiterProcessor('_'))
                ->addRenderer(Document::class, new DocumentRenderer())
                ->addRenderer(Paragraph::class, new ParagraphRenderer())
                ->addRenderer(Heading::class, new LowerHeadingRenderer())
                ->addRenderer(BlockQuote::class, new BlockQuoteRenderer())
                ->addRenderer(ListBlock::class, new ListBlockRenderer())
                ->addRenderer(ListItem::class, new ListItemRenderer())
                ->addRenderer(Emphasis::class, new EmphasisRenderer())
                ->addRenderer(Strong::class, new StrongRenderer())
                ->addRenderer(Link::class, new LinkRenderer())
                ->addRenderer(Newline::class, new NewlineRenderer())
                ->addRenderer(Text::class, new TextRenderer())
            ;
        } catch (AlreadyInitializedException $e) {
            throw new Unrecoverable('extensions register before the first conversion', $e);
        }
    }
}
