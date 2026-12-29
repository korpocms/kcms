<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * A file of an image to deliver (ADR 041). Its bytes never change.
 */
final readonly class MediaFile
{
    public function __construct(
        public string $path,
        public string $mime,
        public string $etag,
    ) {}
}
