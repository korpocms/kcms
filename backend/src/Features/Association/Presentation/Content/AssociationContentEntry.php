<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Association\Domain\PublicApi\AssociationFacade;
use Kcms\Features\Association\Domain\PublicApi\FaviconLookupFailure;

/**
 * The favicon at /content/association/favicon (ADR 041), for anyone. Its
 * address never changes, so browsers ask with the entity tag each time
 * whether the favicon is still the same.
 */
final readonly class AssociationContentEntry implements ContentEntry
{
    public const string PREFIX = 'association';

    private const string FAVICON = 'favicon';

    public function __construct(private AssociationFacade $association) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        if (self::FAVICON !== $rest) {
            return self::notFound();
        }
        $favicon = $this->association->favicon();
        if ($favicon instanceof FaviconLookupFailure) {
            return match ($favicon) {
                FaviconLookupFailure::NotSet => self::notFound(),
                FaviconLookupFailure::StorageFailed => Problem::internalError()->toResponse(),
            };
        }

        return Response::file($favicon->path, 'image/png', 'favicon.png', FileDisposition::Inline, $favicon->etag, $request)
            ->withHeader('Cache-Control', 'no-cache')
        ;
    }

    private static function notFound(): Response
    {
        return Problem::notFound('No content exists at this address.')->toResponse();
    }
}
