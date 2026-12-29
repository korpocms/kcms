<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Features\Website\Domain\PublicApi\PageContent;
use Kcms\Features\Website\Presentation\Html\Views\LayoutState;
use Kcms\Features\Website\Presentation\Html\Views\NotFoundState;
use Kcms\Features\Website\Presentation\Html\Views\PageState;
use Psr\Log\LoggerInterface;

/**
 * The complete documents of the public site, each inside the shared
 * layout (ADR 021).
 */
final readonly class SiteViews
{
    /** The directory of the views below the template root backend/src. */
    public const string TEMPLATES = 'Features/Website/Presentation/Html/Views/';

    /** Names the header while the association has no name. */
    private const string UNNAMED_SITE = 'Startseite';

    /**
     * @param null|string $siteName the name of the association, null while none is set
     */
    public function __construct(
        private HtmlRenderer $renderer,
        private BlockViews $blocks,
        private LoggerInterface $logger,
        private ?string $siteName,
    ) {}

    /**
     * A block that cannot be rendered is logged and left out, so it never
     * costs the visitor the rest of the page (ADR 021).
     */
    #[\NoDiscard]
    public function renderPage(PageContent $page): Html|RenderPageFailure
    {
        $document = $this->page($page, isPreview: false);

        return $document instanceof RenderHtmlFailure ? RenderPageFailure::RenderingFailed : $document;
    }

    /**
     * The page as its editors see it before it is published: marked as a
     * preview, with a note in the place of a block that cannot be
     * rendered (ADR 021).
     */
    #[\NoDiscard]
    public function renderPreview(PageContent $page): Html|RenderPreviewFailure
    {
        $document = $this->page($page, isPreview: true);

        return $document instanceof RenderHtmlFailure ? RenderPreviewFailure::RenderingFailed : $document;
    }

    /**
     * @param null|string $loginHref the login that returns here, null for a visitor who is logged in
     */
    #[\NoDiscard]
    public function renderNotFound(?string $loginHref): Html|RenderNotFoundFailure
    {
        $document = $this->document('not-found.latte', new NotFoundState($loginHref), 'Seite nicht gefunden', isIndexed: false);

        return $document instanceof RenderHtmlFailure ? RenderNotFoundFailure::RenderingFailed : $document;
    }

    #[\NoDiscard]
    private function page(PageContent $page, bool $isPreview): Html|RenderHtmlFailure
    {
        $blocks = [];
        // Every page has one h1: the title of a hero at its start, else its own.
        $hasHeading = false;
        foreach ($page->blocks as $index => $block) {
            $html = $this->blocks->render($block, new BlockContext(0 === $index, $page->images, $page->pagePaths));
            if ($html instanceof RenderBlockFailure) {
                $this->logger->error('Block left out of a public page', ['failure' => $html, 'page' => $page->slug, 'block' => $block->id, 'type' => $block->type]);
                if ($isPreview) {
                    $blocks[] = null;
                }

                continue;
            }
            $blocks[] = $html;
            $hasHeading = $hasHeading || (0 === $index && HeroBlock::TYPE === $block->type);
        }

        return $this->document('page.latte', new PageState($hasHeading ? null : $page->title, $blocks), $page->title, isIndexed: !$isPreview, isPreview: $isPreview);
    }

    #[\NoDiscard]
    private function document(string $template, object $state, string $title, bool $isIndexed, bool $isPreview = false): Html|RenderHtmlFailure
    {
        $content = $this->renderer->render(self::TEMPLATES.$template, $state);
        if ($content instanceof RenderHtmlFailure) {
            return $content;
        }

        return $this->renderer->render(self::TEMPLATES.'layout.latte', new LayoutState(
            null === $this->siteName ? $title : $title.' – '.$this->siteName,
            $this->siteName ?? self::UNNAMED_SITE,
            $isIndexed,
            $isPreview,
            $content,
        ));
    }
}
