<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A file to deliver (ADR 041).
 */
final readonly class Download
{
    /**
     * @param string $path      where its bytes are on disk
     * @param string $mediaType as detected from its content at upload
     * @param bool   $inline    whether the browser may show it: only PDF, PNG, JPEG, GIF, and WebP
     * @param string $etag      changes whenever the bytes do, without quotes
     */
    public function __construct(
        public string $path,
        public string $name,
        public string $mediaType,
        public bool $inline,
        public string $etag,
    ) {}
}
