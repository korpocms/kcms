<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * A member's photo: its media type, such as image/jpeg, and its bytes.
 */
final readonly class Photo
{
    public function __construct(
        public string $mediaType,
        public string $bytes,
    ) {}
}
