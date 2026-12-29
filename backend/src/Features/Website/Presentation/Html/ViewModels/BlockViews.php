<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;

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

    private FeaturesBlock $features;

    private ChecklistBlock $checklist;

    private TimelineBlock $timeline;

    private StatisticsBlock $statistics;

    private QuotesBlock $quotes;

    private FaqBlock $faq;

    private EventsBlock $events;

    private ContactBlock $contact;

    public function __construct(private HtmlRenderer $renderer, MarkdownRenderer $markdown, WebsiteFacade $website)
    {
        $this->text = new TextBlock($markdown);
        $this->hero = new HeroBlock($markdown);
        $this->imageText = new ImageTextBlock($markdown);
        $this->gallery = new GalleryBlock();
        $this->imageCards = new ImageCardsBlock($markdown);
        $this->features = new FeaturesBlock($markdown);
        $this->checklist = new ChecklistBlock($markdown);
        $this->timeline = new TimelineBlock($markdown);
        $this->statistics = new StatisticsBlock();
        $this->quotes = new QuotesBlock($markdown);
        $this->faq = new FaqBlock($markdown);
        $this->events = new EventsBlock($website, $markdown);
        $this->contact = new ContactBlock($markdown);
    }

    /**
     * @param null|ContactForm $contact the form of the contact blocks; null shows none
     */
    #[\NoDiscard]
    public function render(PageBlock $block, BlockContext $context, ?ContactForm $contact = null): Html|RenderBlockFailure
    {
        $view = match ($block->type) {
            TextBlock::TYPE => [TextBlock::TEMPLATE, $this->text->state($block->values)],
            HeroBlock::TYPE => [HeroBlock::TEMPLATE, $this->hero->state($block->values, $context)],
            ImageTextBlock::TYPE => [ImageTextBlock::TEMPLATE, $this->imageText->state($block->values, $context)],
            GalleryBlock::TYPE => [GalleryBlock::TEMPLATE, $this->gallery->state($block->values, $context)],
            ImageCardsBlock::TYPE => [ImageCardsBlock::TEMPLATE, $this->imageCards->state($block->values, $context)],
            FeaturesBlock::TYPE => [FeaturesBlock::TEMPLATE, $this->features->state($block->values)],
            ChecklistBlock::TYPE => [ChecklistBlock::TEMPLATE, $this->checklist->state($block->values, $context)],
            TimelineBlock::TYPE => [TimelineBlock::TEMPLATE, $this->timeline->state($block->values)],
            StatisticsBlock::TYPE => [StatisticsBlock::TEMPLATE, $this->statistics->state($block->values)],
            QuotesBlock::TYPE => [QuotesBlock::TEMPLATE, $this->quotes->state($block->values)],
            FaqBlock::TYPE => [FaqBlock::TEMPLATE, $this->faq->state($block->values, $context)],
            EventsBlock::TYPE => [EventsBlock::TEMPLATE, $this->events->state($block->values)],
            ContactBlock::TYPE => [ContactBlock::TEMPLATE, $this->contact->state($block, $contact)],
            default => null,
        };
        if (null === $view) {
            return RenderBlockFailure::UnknownType;
        }
        [$template, $state] = $view;
        if ($state instanceof EventsStateFailure) {
            return RenderBlockFailure::DataUnavailable;
        }
        $html = $this->renderer->render(SiteViews::TEMPLATES.$template, $state);

        return $html instanceof RenderHtmlFailure ? RenderBlockFailure::RenderingFailed : $html;
    }
}
