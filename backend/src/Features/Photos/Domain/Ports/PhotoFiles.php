<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Ports;

use Kcms\Features\Photos\Domain\Model\ImageSize;
use Kcms\Features\Photos\Domain\Model\StoredImage;

/**
 * The image files of the photos, stored under the photo ID (ADR 048).
 * Client names never reach a file system path.
 */
interface PhotoFiles
{
    /**
     * Reads the uploaded image, and writes every size of it as a JPEG
     * without metadata. Nothing is left behind when it fails.
     */
    #[\NoDiscard]
    public function store(string $id, string $sourcePath): StoredImage|StorePhotoFailure;

    /**
     * Where the file of the size is, whether it exists or not.
     */
    public function path(string $id, ImageSize $size): string;

    /**
     * Removes every file of the photo; files that do not exist count as
     * removed.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeletePhotoFilesFailure;

    /**
     * A ZIP archive with the originals of the photos under the names
     * given, by photo ID, in a temporary file that is removed when the
     * request ends.
     *
     * @param array<string, string> $names the name in the archive by photo ID, each unique
     */
    #[\NoDiscard]
    public function archive(array $names): ArchivePhotosFailure|string;
}
