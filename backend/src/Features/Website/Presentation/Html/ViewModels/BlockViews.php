<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;

/**
 * Renders a block with the view of its type (ADR 023). A new block type
 * adds its view model here.
 */
final readonly class BlockViews
{
    private TextBlock $text;

    private HeroBlock $hero;

    private ImageTextBlock $imageText;

    private GalleryBlock $gallery;

    private ImageCardsBlock $imageCards;

    public function __construct(private HtmlRenderer $renderer, MarkdownRenderer $markdown)
    {
        $this->text = new TextBlock($markdown);
        $this->hero = new HeroBlock($markdown);
        $this->imageText = new ImageTextBlock($markdown);
        $this->gallery = new GalleryBlock();
        $this->imageCards = new ImageCardsBlock($markdown);
    }

    #[\NoDiscard]
    public function render(PageBlock $block, BlockContext $context): Html|RenderBlockFailure
    {
        $view = match ($block->type) {
            TextBlock::TYPE => [TextBlock::TEMPLATE, $this->text->state($block->values)],
            HeroBlock::TYPE => [HeroBlock::TEMPLATE, $this->hero->state($block->values, $context)],
            ImageTextBlock::TYPE => [ImageTextBlock::TEMPLATE, $this->imageText->state($block->values, $context)],
            GalleryBlock::TYPE => [GalleryBlock::TEMPLATE, $this->gallery->state($block->values, $context)],
            ImageCardsBlock::TYPE => [ImageCardsBlock::TEMPLATE, $this->imageCards->state($block->values, $context)],
            default => null,
        };
        if (null === $view) {
            return RenderBlockFailure::UnknownType;
        }
        [$template, $state] = $view;
        $html = $this->renderer->render(SiteViews::TEMPLATES.$template, $state);

        return $html instanceof RenderHtmlFailure ? RenderBlockFailure::RenderingFailed : $html;
    }
}
