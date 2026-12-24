<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * A ZIP archive of photos to deliver (ADR 041): where it lies, and the
 * entity tag of the photos it holds.
 */
final readonly class PhotoArchive
{
    public function __construct(
        public string $path,
        public string $etag,
    ) {}
}
