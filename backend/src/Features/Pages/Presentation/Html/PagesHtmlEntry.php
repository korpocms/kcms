<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Html;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Pages\Domain\PublicApi\PagesFacade;
use Kcms\Features\Pages\Domain\PublicApi\PublishedFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Pages\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Pages\Presentation\Html\ViewModels\SiteViews;
use Psr\Log\LoggerInterface;

/**
 * Answers every address of the public site (ADR 021): the homepage at "/"
 * and each other page at "/<slug>".
 */
final readonly class PagesHtmlEntry
{
    private const string LOGIN = '/app/login?next=';

    private SiteViews $views;

    /**
     * @param Security    $security holds the principal of the request, already authenticated
     * @param null|string $siteName the name of the association, null while none is set
     */
    public function __construct(
        private PagesFacade $pages,
        private Security $security,
        HtmlRenderer $renderer,
        MarkdownRenderer $markdown,
        LoggerInterface $logger,
        ?string $siteName,
    ) {
        $this->views = new SiteViews($renderer, new BlockViews($renderer, $markdown), $logger, $siteName);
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

        // A new revision is visible at once.
        return $html instanceof RenderPageFailure
            ? Problem::internalError()->toResponse()
            : Response::html((string) $html)->withHeader('Cache-Control', 'private, no-cache');
    }

    /**
     * Never tells whether something exists at the address (ADR 021).
     */
    private function notFound(Request $request): Response
    {
        $isLoggedIn = null !== $this->security->principal()->user;
        $html = $this->views->renderNotFound($isLoggedIn ? null : self::LOGIN.rawurlencode($request->path));

        return $html instanceof RenderNotFoundFailure
            ? Problem::internalError()->toResponse()
            : Response::html((string) $html, 404)->withHeader('Cache-Control', 'private, no-store')->withHeader('X-Robots-Tag', 'noindex');
    }
}
