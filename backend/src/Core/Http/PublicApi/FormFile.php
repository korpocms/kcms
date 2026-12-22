<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * A file field of a multipart/form-data request as PHP reports it in
 * $_FILES, before it is checked. Operations read it through
 * Request::uploadedFile(); tests build requests with it, because PHP
 * fills $_FILES only for real uploads.
 */
final readonly class FormFile
{
    /**
     * @param string $clientName    the file name the browser sent
     * @param string $temporaryPath where PHP stored the bytes
     * @param int    $size          in bytes
     * @param int    $error         one of PHP's UPLOAD_ERR_* constants
     */
    public function __construct(
        public string $clientName,
        public string $temporaryPath,
        public int $size,
        public int $error = UPLOAD_ERR_OK,
    ) {}
}
