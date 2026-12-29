<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\PublicApi;

/**
 * The favicon to deliver (ADR 041): where its PNG is, and the entity tag
 * of its bytes, without quotes.
 */
final readonly class Favicon
{
    public function __construct(
        public string $path,
        public string $etag,
    ) {}
}
