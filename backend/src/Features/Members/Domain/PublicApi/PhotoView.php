<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A member's photo: its media type, such as image/jpeg, and its bytes in
 * base64.
 */
final readonly class PhotoView
{
    public function __construct(
        public string $mediaType,
        public string $base64,
    ) {}
}
