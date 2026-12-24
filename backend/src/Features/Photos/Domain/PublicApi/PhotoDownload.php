<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * A file of a photo to deliver (ADR 041): where its JPEG is, and the
 * entity tag of its bytes, which never change.
 */
final readonly class PhotoDownload
{
    public function __construct(
        public string $path,
        public string $etag,
    ) {}
}
