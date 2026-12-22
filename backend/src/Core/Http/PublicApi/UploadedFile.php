<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * A file that PHP received in a multipart/form-data request and stored
 * in its temporary upload directory. PHP deletes the file when the
 * request ends, so whoever keeps it moves it away first.
 */
final readonly class UploadedFile
{
    /**
     * @param string $clientName    the file name the browser sent; any text, never a path to trust
     * @param string $temporaryPath where PHP stored the bytes
     * @param int    $size          in bytes
     */
    public function __construct(
        public string $clientName,
        public string $temporaryPath,
        public int $size,
    ) {}
}
