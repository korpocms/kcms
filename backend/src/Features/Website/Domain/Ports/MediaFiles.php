<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Ports;

use Kcms\Features\Website\Domain\Model\ImageSize;
use Kcms\Features\Website\Domain\Model\StoredMedia;

/**
 * The files of the uploaded images, stored under the ID of the image.
 * Client names never reach a file system path.
 */
interface MediaFiles
{
    /**
     * Reads the uploaded image and writes every size of it without
     * metadata. Nothing is left behind when it fails.
     */
    #[\NoDiscard]
    public function store(string $id, string $sourcePath): StoredMedia|StoreMediaFailure;

    /**
     * Where the file of the size is, whether it exists or not.
     */
    public function path(string $id, ImageSize $size): string;

    /**
     * Removes every file of the image; files that do not exist count as
     * removed.
     */
    #[\NoDiscard]
    public function delete(string $id): ?DeleteMediaFilesFailure;
}
