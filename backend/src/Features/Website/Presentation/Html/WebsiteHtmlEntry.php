<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\PublicApi\NavigationLinksFailure;
use Kcms\Features\Website\Domain\PublicApi\PreviewFailure;
use Kcms\Features\Website\Domain\PublicApi\PublishedFailure;
use Kcms\Features\Website\Domain\PublicApi\SitemapFailure;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPreviewFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\SearchEngineFiles;
use Kcms\Features\Website\Presentation\Html\ViewModels\SiteViews;
use Psr\Log\LoggerInterface;

/**
 * Answers every address of the public site (ADR 021): the homepage at "/"
 * and each other page at "/<slug>". With ?view=preview, a page shows its
 * latest revision to those who may edit it. /robots.txt and /sitemap.xml
 * lead search engines to the pages.
 */
final readonly class WebsiteHtmlEntry
{
    private const string LOGIN = '/app/login?next=';

    /** The query of a preview (ADR 021). */
    private const string PREVIEW = 'view=preview';

    /**
     * @param Security    $security    holds the principal of the request, already authenticated
     * @param null|string $siteName    the name of the association, null while none is set
     * @param null|string $mainAddress the first address of the association settings, such as
     *                                 "https://verein.example", null while none is set; never taken
     *                                 from the request, whose Host header anyone can choose
     */
    public function __construct(
        private WebsiteFacade $pages,
        private Security $security,
        private HtmlRenderer $renderer,
        private MarkdownRenderer $markdown,
        private LoggerInterface $logger,
        private ?string $siteName,
        private ?string $mainAddress,
    ) {}

    /**
     * @return null|Response null for "/" while no homepage is published
     */
    public function respond(Request $request): ?Response
    {
        if (!in_array($request->method, ['GET', 'HEAD'], true)) {
            return Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
        }
        if (SearchEngineFiles::ROBOTS === $request->path) {
            return new Response(200, [['Content-Type', 'text/plain; charset=utf-8'], ['Cache-Control', 'no-cache']], SearchEngineFiles::robots($this->mainAddress));
        }
        if (SearchEngineFiles::SITEMAP === $request->path) {
            return $this->sitemap($request);
        }
        $slug = '/' === $request->path ? null : substr($request->path, 1);
        if (null !== $slug && self::PREVIEW === $request->query) {
            return $this->preview($slug, $request);
        }
        $page = $this->pages->published($slug);
        if ($page instanceof PublishedFailure) {
            return match ($page) {
                PublishedFailure::NotFound => null === $slug ? null : $this->notFound($request),
                PublishedFailure::ContentUnreadable, PublishedFailure::DatabaseFailed => Problem::internalError()->toResponse(),
            };
        }
        if (null !== $slug && $page->isHomepage) {
            // The homepage has one address (ADR 022). Another page may
            // become the homepage, so browsers must not remember it.
            return new Response(302, [['Location', '/'], ['Cache-Control', 'no-store']]);
        }
        $html = $this->views()->renderPage($page);

        // A new revision is visible at once.
        return $html instanceof RenderPageFailure
            ? Problem::internalError()->toResponse()
            : Response::html((string) $html)->withHeader('Cache-Control', 'private, no-cache');
    }

    private function sitemap(Request $request): Response
    {
        if (null === $this->mainAddress) {
            return $this->notFound($request);
        }
        $pages = $this->pages->sitemap();

        return $pages instanceof SitemapFailure
            ? Problem::internalError()->toResponse()
            : new Response(200, [['Content-Type', 'application/xml; charset=utf-8'], ['Cache-Control', 'no-cache']], SearchEngineFiles::sitemap($this->mainAddress, $pages));
    }

    /**
     * The documents with the current navigation. Without it, which the
     * feature has logged, visitors still get the page.
     */
    private function views(): SiteViews
    {
        $navigation = $this->pages->navigationLinks();

        return new SiteViews(
            $this->renderer,
            new BlockViews($this->renderer, $this->markdown),
            $this->logger,
            $this->siteName,
            $this->mainAddress,
            $navigation instanceof NavigationLinksFailure ? [] : $navigation,
        );
    }

    /**
     * The latest revision of the page. Who may not see drafts gets the
     * answer of a missing page, also for a published one.
     */
    private function preview(string $slug, Request $request): Response
    {
        $page = $this->pages->preview($slug);
        if ($page instanceof PreviewFailure) {
            return match ($page) {
                PreviewFailure::Denied, PreviewFailure::NotFound => $this->notFound($request),
                PreviewFailure::ContentUnreadable, PreviewFailure::DatabaseFailed => Problem::internalError()->toResponse(),
            };
        }
        $html = $this->views()->renderPreview($page);

        return $html instanceof RenderPreviewFailure
            ? Problem::internalError()->toResponse()
            : self::unlisted(Response::html((string) $html));
    }

    /**
     * Never tells whether something exists at the address (ADR 021).
     */
    private function notFound(Request $request): Response
    {
        $isLoggedIn = null !== $this->security->principal()->user;
        $html = $this->views()->renderNotFound($isLoggedIn ? null : self::LOGIN.rawurlencode($request->path.(self::PREVIEW === $request->query ? '?'.self::PREVIEW : '')));

        return $html instanceof RenderNotFoundFailure
            ? Problem::internalError()->toResponse()
            : self::unlisted(Response::html((string) $html, 404));
    }

    /**
     * Neither kept by caches nor listed by search engines.
     */
    private static function unlisted(Response $response): Response
    {
        return $response->withHeader('Cache-Control', 'private, no-store')->withHeader('X-Robots-Tag', 'noindex');
    }
}
