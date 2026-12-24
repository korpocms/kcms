<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Presentation\Content;

use Kcms\Core\Http\PublicApi\ContentEntry;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Features\Photos\Domain\PublicApi\ArchiveDenied;
use Kcms\Features\Photos\Domain\PublicApi\ArchiveFailure;
use Kcms\Features\Photos\Domain\PublicApi\ArchiveRefused;
use Kcms\Features\Photos\Domain\PublicApi\DownloadDenied;
use Kcms\Features\Photos\Domain\PublicApi\DownloadFailure;
use Kcms\Features\Photos\Domain\PublicApi\DownloadRefused;
use Kcms\Features\Photos\Domain\PublicApi\PhotosFacade;
use Kcms\Features\Photos\Domain\PublicApi\PhotoSize;

/**
 * The photos at /content/photos/<id>/<size>/<name> (ADR 041, ADR 048):
 * the ID and the size, thumb, large, or original, decide what is
 * delivered, the name is what the browser offers as the download name.
 * Photos are shown inline unless ?download asks for a download.
 * /content/photos/album/<eventId>/<name>.zip?photos=<id>,<id> sends the
 * originals of photos of an album as one ZIP archive. A photo
 * the caller may not see answers 404 like a missing one (ADR 039), an
 * anonymous caller 401.
 */
final readonly class PhotosContentEntry implements ContentEntry
{
    public const string PREFIX = 'photos';

    private const string DOWNLOAD = 'download';

    private const string ALBUM = 'album';

    private const string PHOTOS = 'photos';

    public function __construct(private PhotosFacade $photos) {}

    public function prefix(): string
    {
        return self::PREFIX;
    }

    public function respond(string $rest, Request $request): Response
    {
        $segments = explode('/', $rest);
        if (3 !== count($segments) || '' === $segments[0] || '' === $segments[2]) {
            return self::notFound();
        }
        [$id, $sizeName, $name] = array_map(rawurldecode(...), $segments);
        if (self::ALBUM === $id) {
            return $this->archive($sizeName, $name, $request);
        }
        $size = PhotoSize::tryFrom($sizeName);
        if (null === $size) {
            return self::notFound();
        }
        $download = $this->photos->download($id, $size);
        if ($download instanceof DownloadFailure) {
            return match (true) {
                $download instanceof DownloadDenied => $download->principalIsAnonymous
                    ? Problem::unauthorized('Log in to see this photo.')->toResponse()
                    : self::notFound(),
                $download instanceof DownloadRefused => match ($download) {
                    DownloadRefused::UnknownPhoto => self::notFound(),
                    DownloadRefused::DatabaseFailed, DownloadRefused::EventsUnavailable => Problem::internalError()->toResponse(),
                },
            };
        }

        return Response::file(
            $download->path,
            'image/jpeg',
            $name,
            $request->hasQueryParameter(self::DOWNLOAD) ? FileDisposition::Attachment : FileDisposition::Inline,
            $download->etag,
            $request,
        );
    }

    private function archive(string $eventId, string $name, Request $request): Response
    {
        parse_str($request->query, $query);
        $ids = $query[self::PHOTOS] ?? null;
        if (!is_string($ids) || !str_ends_with($name, '.zip')) {
            return self::notFound();
        }
        $archive = $this->photos->archive($eventId, array_values(array_filter(explode(',', $ids), static fn (string $id): bool => '' !== $id)));
        if ($archive instanceof ArchiveFailure) {
            return match (true) {
                $archive instanceof ArchiveDenied => $archive->principalIsAnonymous
                    ? Problem::unauthorized('Log in to download these photos.')->toResponse()
                    : self::notFound(),
                $archive instanceof ArchiveRefused => match ($archive) {
                    ArchiveRefused::UnknownEvent, ArchiveRefused::UnknownPhoto => self::notFound(),
                    ArchiveRefused::TooManyPhotos => Problem::badRequest(sprintf('An archive holds 1 to %d photos.', PhotosFacade::MAX_ARCHIVE))->toResponse(),
                    ArchiveRefused::DatabaseFailed, ArchiveRefused::StorageFailed, ArchiveRefused::EventsUnavailable => Problem::internalError()->toResponse(),
                },
            };
        }

        return Response::file($archive->path, 'application/zip', $name, FileDisposition::Attachment, $archive->etag, $request);
    }

    private static function notFound(): Response
    {
        return Problem::notFound('No photo exists at this address.')->toResponse();
    }
}
