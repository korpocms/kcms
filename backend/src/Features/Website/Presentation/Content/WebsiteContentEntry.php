<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Website\Domain\PublicApi\MediaFileFailure;
use Kcms\Features\Website\Domain\PublicApi\MediaSize;
use Kcms\Features\Website\Domain\PublicApi\WebsiteFacade;

/**
 * What the public pages load below /content/website/ (ADR 041), for
 * anyone. public.css is their style sheet: its address never changes, so
 * browsers ask with the entity tag each time whether it is still the same.
 * media/<id> is an uploaded image and media/<id>/<size> a smaller file of
 * it; its bytes never change, so browsers keep it for a year.
 */
final readonly class WebsiteContentEntry implements ContentEntry
{
    public const string PREFIX = 'website';

    private const string STYLE_SHEET = 'public.css';

    private const string MEDIA = '~^media/([0-9a-f-]{36})(?:/(small|medium|large))?$~D';

    /**
     * @param null|WebsiteFacade $pages null while no database is configured
     */
    public function __construct(private ?WebsiteFacade $pages) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        if (1 === preg_match(self::MEDIA, $rest, $match)) {
            return $this->media($match[1], MediaSize::from($match[2] ?? MediaSize::Large->value), $request);
        }
        $path = __DIR__.'/'.self::STYLE_SHEET;
        $etag = self::STYLE_SHEET === $rest ? @hash_file('xxh128', $path) : false;
        if (false === $etag) {
            return self::notFound();
        }

        return Response::file($path, 'text/css; charset=utf-8', self::STYLE_SHEET, FileDisposition::Inline, $etag, $request)
            ->withHeader('Cache-Control', 'no-cache')
        ;
    }

    private function media(string $id, MediaSize $size, Request $request): Response
    {
        $file = $this->pages?->mediaFile($id, $size) ?? MediaFileFailure::UnknownImage;
        if ($file instanceof MediaFileFailure) {
            return match ($file) {
                MediaFileFailure::UnknownImage => self::notFound(),
                MediaFileFailure::DatabaseFailed => Problem::internalError()->toResponse(),
            };
        }

        return Response::file($file->path, $file->mime, $id.('image/png' === $file->mime ? '.png' : '.jpg'), FileDisposition::Inline, $file->etag, $request)
            ->withHeader('Cache-Control', 'public, max-age=31536000, immutable')
        ;
    }

    private static function notFound(): Response
    {
        return Problem::notFound('No content exists at this address.')->toResponse();
    }
}
