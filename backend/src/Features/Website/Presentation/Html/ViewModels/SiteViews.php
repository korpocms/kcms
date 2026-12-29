<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Rendering\PublicApi\Html;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\RenderHtmlFailure;
use Kcms\Features\Website\Domain\PublicApi\NavigationLink;
use Kcms\Features\Website\Domain\PublicApi\PageContent;
use Kcms\Features\Website\Presentation\Html\Views\BandState;
use Kcms\Features\Website\Presentation\Html\Views\BandTone;
use Kcms\Features\Website\Presentation\Html\Views\LayoutState;
use Kcms\Features\Website\Presentation\Html\Views\NavigationItem;
use Kcms\Features\Website\Presentation\Html\Views\NotFoundState;
use Kcms\Features\Website\Presentation\Html\Views\PageMetadata;
use Kcms\Features\Website\Presentation\Html\Views\PageState;
use Kcms\Features\Website\Presentation\Html\Views\SocialImageState;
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
     * @param null|string          $siteName    the name of the association, null while none is set
     * @param null|string          $mainAddress such as "https://verein.example", null while none is set
     * @param list<NavigationLink> $navigation  what every document shows in its header
     */
    public function __construct(
        private HtmlRenderer $renderer,
        private BlockViews $blocks,
        private LoggerInterface $logger,
        private ?string $siteName,
        private ?string $mainAddress = null,
        private array $navigation = [],
    ) {}

    /**
     * A block that cannot be rendered is logged and left out, so it never
     * costs the visitor the rest of the page (ADR 021).
     *
     * @param null|ContactForm $contact null for a page without a contact block
     */
    #[\NoDiscard]
    public function renderPage(PageContent $page, ?ContactForm $contact = null): Html|RenderPageFailure
    {
        $document = $this->page($page, $contact, isPreview: false);

        return $document instanceof RenderHtmlFailure ? RenderPageFailure::RenderingFailed : $document;
    }

    /**
     * The page as its editors see it before it is published: marked as a
     * preview, with a note in the place of a block that cannot be
     * rendered (ADR 021).
     *
     * @param null|ContactForm $contact null for a page without a contact block
     */
    #[\NoDiscard]
    public function renderPreview(PageContent $page, ?ContactForm $contact = null): Html|RenderPreviewFailure
    {
        $document = $this->page($page, $contact, isPreview: true);

        return $document instanceof RenderHtmlFailure ? RenderPreviewFailure::RenderingFailed : $document;
    }

    /**
     * @param null|string $loginHref the login that returns here, null for a visitor who is logged in
     */
    #[\NoDiscard]
    public function renderNotFound(?string $loginHref): Html|RenderNotFoundFailure
    {
        $document = $this->document('not-found.latte', new NotFoundState($loginHref), $this->titled('Seite nicht gefunden'), isIndexed: false);

        return $document instanceof RenderHtmlFailure ? RenderNotFoundFailure::RenderingFailed : $document;
    }

    #[\NoDiscard]
    private function page(PageContent $page, ?ContactForm $contact, bool $isPreview): Html|RenderHtmlFailure
    {
        $bands = [];
        $tone = null;
        // Every page has one h1: the title of a hero at its start, else its own.
        $hasHeading = false;
        foreach ($page->blocks as $index => $block) {
            $html = $this->blocks->render($block, new BlockContext(0 === $index, $page->images, $page->pagePaths), $contact);
            if ($html instanceof RenderBlockFailure) {
                $this->logger->error('Block left out of a public page', ['failure' => $html, 'page' => $page->slug, 'block' => $block->id, 'type' => $block->type]);
                if ($isPreview) {
                    $bands[] = null;
                }

                continue;
            }
            // A contact block that cannot receive messages is empty.
            if ('' === trim((string) $html)) {
                continue;
            }
            $tone = BandTone::after($tone, $block->values->choice('background'));
            $bands[] = new BandState($tone, $html);
            $hasHeading = $hasHeading || (0 === $index && HeroBlock::TYPE === $block->type);
        }

        $path = $page->isHomepage ? '/' : '/'.$page->slug;

        return $this->document(
            'page.latte',
            new PageState($hasHeading ? null : $page->title, $bands),
            // Search engines show the search title as it is written.
            '' === $page->seo->searchTitle ? $this->titled($page->title) : $page->seo->searchTitle,
            isIndexed: !$isPreview && $page->seo->isIndexed,
            isPreview: $isPreview,
            path: $path,
            metadata: $isPreview ? null : $this->metadata($page, $path),
        );
    }

    private function metadata(PageContent $page, string $path): PageMetadata
    {
        $seo = $page->seo;
        $firstSet = static fn (string ...$texts): ?string => array_find($texts, static fn (string $text): bool => '' !== $text);

        return new PageMetadata(
            $firstSet($seo->description),
            $firstSet($seo->socialTitle, $seo->searchTitle) ?? $page->title,
            $firstSet($seo->socialDescription, $seo->description),
            $this->siteName,
            null === $this->mainAddress ? null : $this->mainAddress.$path,
            $this->socialImage($page),
        );
    }

    private function socialImage(PageContent $page): ?SocialImageState
    {
        $picture = new BlockContext(images: $page->images)->picture($page->seo->image, '');

        return null === $this->mainAddress || null === $picture
            ? null
            : new SocialImageState($this->mainAddress.$picture->src, $picture->width, $picture->height, $picture->alt);
    }

    private function titled(string $title): string
    {
        return null === $this->siteName ? $title : $title.' – '.$this->siteName;
    }

    /**
     * @param null|string $path the address of the page, null for a document without one
     */
    #[\NoDiscard]
    private function document(string $template, object $state, string $documentTitle, bool $isIndexed, bool $isPreview = false, ?string $path = null, ?PageMetadata $metadata = null): Html|RenderHtmlFailure
    {
        $content = $this->renderer->render(self::TEMPLATES.$template, $state);
        if ($content instanceof RenderHtmlFailure) {
            return $content;
        }

        return $this->renderer->render(self::TEMPLATES.'layout.latte', new LayoutState(
            $documentTitle,
            $this->siteName ?? self::UNNAMED_SITE,
            $isIndexed,
            $isPreview,
            $content,
            array_map(static fn (NavigationLink $link): NavigationItem => new NavigationItem($link->label, $link->href, $link->href === $path), $this->navigation),
            $metadata,
        ));
    }
}
