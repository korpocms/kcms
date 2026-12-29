<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\PublicApi\PreviewFailure;
use Kcms\Features\Website\Domain\PublicApi\PublishedFailure;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPreviewFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\SiteViews;
use Psr\Log\LoggerInterface;

/**
 * Answers every address of the public site (ADR 021): the homepage at "/"
 * and each other page at "/<slug>". With ?view=preview, a page shows its
 * latest revision to those who may edit it.
 */
final readonly class WebsiteHtmlEntry
{
    private const string LOGIN = '/app/login?next=';

    /** The query of a preview (ADR 021). */
    private const string PREVIEW = 'view=preview';

    private SiteViews $views;

    /**
     * @param Security    $security holds the principal of the request, already authenticated
     * @param null|string $siteName the name of the association, null while none is set
     */
    public function __construct(
        private WebsiteFacade $pages,
        private Security $security,
        HtmlRenderer $renderer,
        MarkdownRenderer $markdown,
        LoggerInterface $logger,
        ?string $siteName,
    ) {
        $this->views = new SiteViews($renderer, new BlockViews($renderer, $markdown, $pages), $logger, $siteName);
    }

    /**
     * @return null|Response null for "/" while no homepage is published
     */
    public function respond(Request $request): ?Response
    {
        if (!in_array($request->method, ['GET', 'HEAD'], true)) {
            return Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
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
        $html = $this->views->renderPage($page);

        // A new revision is visible at once. Always private, never shared
        // by caches: blocks show what this visitor may see (ADR 021).
        return $html instanceof RenderPageFailure
            ? Problem::internalError()->toResponse()
            : Response::html((string) $html)->withHeader('Cache-Control', 'private, no-cache');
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
        $html = $this->views->renderPreview($page);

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
        $html = $this->views->renderNotFound($isLoggedIn ? null : self::LOGIN.rawurlencode($request->path.(self::PREVIEW === $request->query ? '?'.self::PREVIEW : '')));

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
