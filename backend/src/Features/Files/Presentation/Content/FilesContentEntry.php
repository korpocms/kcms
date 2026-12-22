<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Files\Domain\PublicApi\DownloadDenied;
use Kcms\Features\Files\Domain\PublicApi\DownloadFailure;
use Kcms\Features\Files\Domain\PublicApi\DownloadRefused;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;

/**
 * The files of the Dateiablage at /content/files/<id>/<name> (ADR 041):
 * the ID decides what is delivered, the name is what the browser offers
 * as the download name. PDF and images the browser can show are sent
 * inline unless ?download asks for a download; everything else is
 * always downloaded. A file the caller may not read answers 404 like a
 * missing one (ADR 039), an anonymous caller 401.
 */
final readonly class FilesContentEntry implements ContentEntry
{
    public const string PREFIX = 'files';

    private const string DOWNLOAD = 'download';

    public function __construct(private FilesFacade $files) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        $segments = explode('/', $rest);
        if (2 !== count($segments) || '' === $segments[0] || '' === $segments[1]) {
            return self::notFound();
        }
        [$id, $name] = array_map(rawurldecode(...), $segments);

        $download = $this->files->download($id);
        if ($download instanceof DownloadFailure) {
            return match (true) {
                $download instanceof DownloadDenied => Problem::unauthorized('Log in to open this file.')->toResponse(),
                $download instanceof DownloadRefused => match ($download) {
                    DownloadRefused::UnknownFile => self::notFound(),
                    DownloadRefused::DatabaseFailed => Problem::internalError()->toResponse(),
                },
            };
        }
        $inline = $download->inline && !$request->hasQueryParameter(self::DOWNLOAD);

        return Response::file(
            $download->path,
            $download->mediaType,
            $name,
            $inline ? FileDisposition::Inline : FileDisposition::Attachment,
            $download->etag,
            $request,
        );
    }

    private static function notFound(): Response
    {
        return Problem::notFound('No file exists at this address.')->toResponse();
    }
}
