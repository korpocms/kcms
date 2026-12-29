<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html;

use Kcms\Core\Http\PublicApi\OriginCheck;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Rendering\PublicApi\HtmlRenderer;
use Kcms\Core\Rendering\PublicApi\MarkdownRenderer;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Website\Domain\PublicApi\ContactInput;
use Kcms\Features\Website\Domain\PublicApi\NavigationLinksFailure;
use Kcms\Features\Website\Domain\PublicApi\OpenContactFormFailure;
use Kcms\Features\Website\Domain\PublicApi\PageBlock;
use Kcms\Features\Website\Domain\PublicApi\PageContent;
use Kcms\Features\Website\Domain\PublicApi\PreviewFailure;
use Kcms\Features\Website\Domain\PublicApi\PublishedFailure;
use Kcms\Features\Website\Domain\PublicApi\SitemapFailure;
use Kcms\Features\Website\Domain\PublicApi\SubmitContactFailure;
use Kcms\Features\Website\Domain\PublicApi\SubmitContactInvalid;
use Kcms\Features\Website\Domain\PublicApi\SubmitContactRefused;
use Kcms\Features\Website\Domain\PublicApi\SubmitContactThrottled;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;
use Kcms\Features\Website\Presentation\Html\ViewModels\BlockViews;
use Kcms\Features\Website\Presentation\Html\ViewModels\ContactBlock;
use Kcms\Features\Website\Presentation\Html\ViewModels\ContactForm;
use Kcms\Features\Website\Presentation\Html\ViewModels\ContactReply;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderNotFoundFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPageFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\RenderPreviewFailure;
use Kcms\Features\Website\Presentation\Html\ViewModels\SearchEngineFiles;
use Kcms\Features\Website\Presentation\Html\ViewModels\SiteViews;
use Psr\Log\LoggerInterface;

/**
 * Answers every address of the public site (ADR 021): the homepage at "/"
 * and each other page at "/<slug>". With ?view=preview, a page shows its
 * latest revision to those who may edit it. A page with a contact form
 * takes its messages by POST. /robots.txt and /sitemap.xml lead search
 * engines to the pages.
 */
final readonly class WebsiteHtmlEntry
{
    private const string LOGIN = '/app/login?next=';

    /** The query of a preview (ADR 021). */
    private const string PREVIEW = 'view=preview';

    /** The query that shows the thank-you in the contact block it names. */
    private const string SENT = 'sent=';

    private const string NOT_SENT = 'Deine Nachricht konnte gerade nicht gesendet werden. Versuche es später noch einmal.';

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
        private OriginCheck $originCheck,
    ) {}

    /**
     * @return null|Response null for "/" while no homepage is published
     */
    public function respond(Request $request): ?Response
    {
        $slug = '/' === $request->path ? null : substr($request->path, 1);
        if ('POST' === $request->method) {
            return $this->submit($slug, $request);
        }
        if (!in_array($request->method, ['GET', 'HEAD'], true)) {
            return self::methodNotAllowed();
        }
        if (SearchEngineFiles::ROBOTS === $request->path) {
            return new Response(200, [['Content-Type', 'text/plain; charset=utf-8'], ['Cache-Control', 'no-cache']], SearchEngineFiles::robots($this->mainAddress));
        }
        if (SearchEngineFiles::SITEMAP === $request->path) {
            return $this->sitemap($request);
        }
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
        $sent = str_starts_with($request->query, self::SENT) ? substr($request->query, strlen(self::SENT)) : null;
        $html = $this->views()->renderPage($page, $this->contactForm($page, sentBlockId: $sent));
        if ($html instanceof RenderPageFailure) {
            return Problem::internalError()->toResponse();
        }

        // A new revision is visible at once. Always private, never shared
        // by caches: blocks show what this visitor may see (ADR 021).
        return null === $sent
            ? Response::html((string) $html)->withHeader('Cache-Control', 'private, no-cache')
            : self::unlisted(Response::html((string) $html));
    }

    /**
     * Takes a message of the page's contact form. A page without one
     * refuses POST like every other address.
     */
    private function submit(?string $slug, Request $request): Response
    {
        $page = $this->pages->published($slug);
        if ($page instanceof PublishedFailure) {
            return match ($page) {
                PublishedFailure::NotFound => self::methodNotAllowed(),
                PublishedFailure::ContentUnreadable, PublishedFailure::DatabaseFailed => Problem::internalError()->toResponse(),
            };
        }
        $blocks = self::contactBlocks($page);
        if ([] === $blocks) {
            return self::methodNotAllowed();
        }
        if ($request->bodyTooLarge) {
            return Problem::payloadTooLarge()->toResponse();
        }
        if (!$this->originCheck->allows($request)) {
            return Problem::forbidden('The request does not come from an origin of this installation.')->toResponse();
        }
        if (!$request->isUrlEncodedForm()) {
            return Problem::unsupportedMediaType('application/x-www-form-urlencoded')->toResponse();
        }
        $fields = $request->urlEncodedFields();
        // The block may have been replaced since the form was shown.
        $blockId = array_find($blocks, static fn (string $id): bool => $id === ($fields['block'] ?? '')) ?? $blocks[0];
        $input = new ContactInput(
            $fields['name'] ?? '',
            $fields['email'] ?? '',
            $fields['phone'] ?? '',
            $fields['message'] ?? '',
            $fields['website'] ?? '',
            $fields['token'] ?? '',
            $request->remoteAddress,
        );
        $failure = $this->pages->submitContact($slug, $input);
        if (null === $failure) {
            // Reloading the answer does not send the message again.
            return new Response(303, [['Location', self::address($page).'?'.self::SENT.$blockId.'#'.ContactBlock::anchor($blockId)], ['Cache-Control', 'no-store']]);
        }

        return $this->notSent($page, $blockId, $input, $failure);
    }

    /**
     * The page again, with the values of the form and why it was not sent.
     */
    private function notSent(PageContent $page, string $blockId, ContactInput $input, SubmitContactFailure $failure): Response
    {
        [$status, $problems, $notice] = match (true) {
            $failure instanceof SubmitContactInvalid => [422, $failure->problems, null],
            $failure instanceof SubmitContactThrottled => [429, [], 'Gerade sind zu viele Nachrichten eingegangen. Versuche es später noch einmal.'],
            $failure instanceof SubmitContactRefused => match ($failure) {
                SubmitContactRefused::NoForm => [405, [], null],
                SubmitContactRefused::PageUnreadable, SubmitContactRefused::DatabaseFailed => [500, [], self::NOT_SENT],
                SubmitContactRefused::Closed, SubmitContactRefused::NotSent => [503, [], self::NOT_SENT],
            },
        };
        if (405 === $status) {
            return self::methodNotAllowed();
        }
        $html = $this->views()->renderPage($page, $this->contactForm($page, reply: new ContactReply($blockId, $input, $problems, $notice)));
        if ($html instanceof RenderPageFailure) {
            return Problem::internalError()->toResponse();
        }
        $response = self::unlisted(Response::html((string) $html, $status));

        return $failure instanceof SubmitContactThrottled ? $response->withHeader('Retry-After', (string) $failure->retryAfterSeconds) : $response;
    }

    /**
     * What the contact blocks of the page show, or null without any, so
     * other pages need no settings.
     */
    private function contactForm(PageContent $page, bool $isPreview = false, ?string $sentBlockId = null, ?ContactReply $reply = null): ?ContactForm
    {
        if ([] === self::contactBlocks($page)) {
            return null;
        }
        $token = $this->pages->openContactForm();
        $closed = $token instanceof OpenContactFormFailure ? $token : null;

        return new ContactForm(self::address($page), is_string($token) ? $token : '', $closed, $isPreview, $sentBlockId, $reply);
    }

    /**
     * @return list<string> the IDs of the page's contact blocks
     */
    private static function contactBlocks(PageContent $page): array
    {
        return array_values(array_map(
            static fn (PageBlock $block): string => $block->id,
            array_filter($page->blocks, static fn (PageBlock $block): bool => ContactBlock::TYPE === $block->type),
        ));
    }

    private static function address(PageContent $page): string
    {
        return $page->isHomepage ? '/' : '/'.$page->slug;
    }

    private static function methodNotAllowed(): Response
    {
        return Problem::methodNotAllowed(['GET', 'HEAD'])->toResponse();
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
            new BlockViews($this->renderer, $this->markdown, $this->pages),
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
        $html = $this->views()->renderPreview($page, $this->contactForm($page, isPreview: true));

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
