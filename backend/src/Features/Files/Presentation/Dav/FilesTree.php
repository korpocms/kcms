<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Presentation\Dav;

use Kcms\Core\Dav\PublicApi\ChildrenFailure;
use Kcms\Core\Dav\PublicApi\DavNode;
use Kcms\Core\Dav\PublicApi\DavTree;
use Kcms\Core\Dav\PublicApi\FindNodeFailure;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\PublicApi\DownloadDenied;
use Kcms\Features\Files\Domain\PublicApi\DownloadFailure;
use Kcms\Features\Files\Domain\PublicApi\DownloadRefused;
use Kcms\Features\Files\Domain\PublicApi\EntryAtDenied;
use Kcms\Features\Files\Domain\PublicApi\EntryAtFailure;
use Kcms\Features\Files\Domain\PublicApi\EntryAtRefused;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\ListDenied;
use Kcms\Features\Files\Domain\PublicApi\ListFailure;
use Kcms\Features\Files\Domain\PublicApi\ListRefused;

/**
 * The Dateiablage as a drive at /dav/files/ (ADR 052). Only find() checks
 * files.webdav, through FilesFacade::entryAt(); the server asks it before
 * everything else.
 */
final readonly class FilesTree implements DavTree
{
    public const string PATH = '/dav/files/';

    public function __construct(private FilesFacade $files) {}

    public function displayName(): string
    {
        return 'Dateiablage';
    }

    #[\NoDiscard]
    public function find(array $names): DavNode|FindNodeFailure
    {
        $found = $this->files->entryAt($names);
        if ($found instanceof EntryAtFailure) {
            return match (true) {
                $found instanceof EntryAtDenied => FindNodeFailure::NotPermitted,
                $found instanceof EntryAtRefused => match ($found) {
                    EntryAtRefused::UnknownEntry => FindNodeFailure::NotFound,
                    EntryAtRefused::DatabaseFailed => FindNodeFailure::ReadFailed,
                },
            };
        }

        return null === $found->entry ? new DavNode(null, $this->displayName(), true) : self::node($found->entry);
    }

    #[\NoDiscard]
    public function children(DavNode $directory): array|ChildrenFailure
    {
        $listing = $this->files->list($directory->id);
        if ($listing instanceof ListFailure) {
            return match (true) {
                $listing instanceof ListDenied => throw new Unrecoverable('find() refuses an anonymous principal before a directory is listed'),
                $listing instanceof ListRefused => match ($listing) {
                    ListRefused::UnknownDirectory => ChildrenFailure::NotFound,
                    ListRefused::DatabaseFailed => ChildrenFailure::ReadFailed,
                },
            };
        }

        return array_map(self::node(...), $listing->entries);
    }

    /**
     * Always a download: only the browser shows files inline, and it opens
     * them below /content/files/.
     */
    public function content(DavNode $file, Request $request): Response
    {
        $download = $this->files->download($file->id ?? throw new Unrecoverable('only the root has no ID, and it is a directory'));
        if ($download instanceof DownloadFailure) {
            return match (true) {
                $download instanceof DownloadDenied => throw new Unrecoverable('find() refuses an anonymous principal before a file is sent'),
                $download instanceof DownloadRefused => match ($download) {
                    DownloadRefused::UnknownFile => Problem::notFound('No file exists at this address.')->toResponse(),
                    DownloadRefused::DatabaseFailed => Problem::internalError()->toResponse(),
                },
            };
        }

        return Response::file($download->path, $download->mediaType, $download->name, FileDisposition::Attachment, $download->etag, $request);
    }

    private static function node(EntryView $entry): DavNode
    {
        return new DavNode($entry->id, $entry->name, 'directory' === $entry->kind, $entry->updatedAt, $entry->size, $entry->mediaType, $entry->etag);
    }
}
