<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;

/**
 * The colours of the installation at /content/appearance/theme.css
 * (ADR 034): the style sheet of the chosen theme, which every page links
 * before it paints. It is public and needs neither a session nor the
 * database, so it is also served before the setup and during an update
 * pause (ADR 041). The browser asks on every page whether it is still
 * current, so a changed theme shows on the next page.
 */
final readonly class AppearanceContentEntry implements ContentEntry
{
    public const string PREFIX = 'appearance';

    private const string STYLE_SHEET = 'theme.css';

    /** The style sheets, written by npm run theme:generate. */
    private const string DIRECTORY = __DIR__.'/../Theme';

    public function __construct(private AssociationFacade $association) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        if (self::STYLE_SHEET !== $rest) {
            return Problem::notFound('No style sheet exists at this address.')->toResponse();
        }
        $theme = $this->association->theme()->value;
        $path = self::DIRECTORY.'/'.$theme.'.css';

        // The bytes of a theme change with a release, so its name alone is no entity tag.
        return Response::file(
            $path,
            'text/css; charset=utf-8',
            self::STYLE_SHEET,
            FileDisposition::Inline,
            $theme.'-'.hash_file('xxh128', $path),
            $request,
        )->withHeader('Cache-Control', 'no-cache');
    }
}
