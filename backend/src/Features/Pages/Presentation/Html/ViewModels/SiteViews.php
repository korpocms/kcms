<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Features\Pages\Domain\PublicApi\PublishedPage;
use Kcms\Features\Pages\Presentation\Html\Views\LayoutState;
use Kcms\Features\Pages\Presentation\Html\Views\NotFoundState;
use Kcms\Features\Pages\Presentation\Html\Views\PageState;
use Psr\Log\LoggerInterface;

/**
 * The complete documents of the public site, each inside the shared
 * layout (ADR 021).
 */
final readonly class SiteViews
{
    /** The directory of the views below the template root backend/src. */
    public const string TEMPLATES = 'Features/Pages/Presentation/Html/Views/';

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
    public function renderPage(PublishedPage $page): Html|RenderPageFailure
    {
        $blocks = [];
        foreach ($page->blocks as $block) {
            $html = $this->blocks->render($block);
            if ($html instanceof RenderBlockFailure) {
                $this->logger->error('Block left out of a public page', ['failure' => $html, 'page' => $page->slug, 'block' => $block->id, 'type' => $block->type]);

                continue;
            }
            $blocks[] = $html;
        }
        $document = $this->document('page.latte', new PageState($page->title, $blocks), $page->title, isIndexed: true);

        return $document instanceof RenderHtmlFailure ? RenderPageFailure::RenderingFailed : $document;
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
    private function document(string $template, object $state, string $title, bool $isIndexed): Html|RenderHtmlFailure
    {
        $content = $this->renderer->render(self::TEMPLATES.$template, $state);
        if ($content instanceof RenderHtmlFailure) {
            return $content;
        }

        return $this->renderer->render(self::TEMPLATES.'layout.latte', new LayoutState(
            null === $this->siteName ? $title : $title.' – '.$this->siteName,
            $this->siteName ?? self::UNNAMED_SITE,
            $isIndexed,
            $content,
        ));
    }
}
