<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * The style sheet of the public pages at /content/website/public.css
 * (ADR 041), for anyone. Its address never changes, so browsers ask with
 * the entity tag each time whether it is still the same.
 */
final readonly class WebsiteContentEntry implements ContentEntry
{
    public const string PREFIX = 'website';

    private const string STYLE_SHEET = 'public.css';

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        $path = __DIR__.'/'.self::STYLE_SHEET;
        $etag = self::STYLE_SHEET === $rest ? @hash_file('xxh128', $path) : false;
        if (false === $etag) {
            return Problem::notFound('No content exists at this address.')->toResponse();
        }

        return Response::file($path, 'text/css; charset=utf-8', self::STYLE_SHEET, FileDisposition::Inline, $etag, $request)
            ->withHeader('Cache-Control', 'no-cache')
        ;
    }
}
