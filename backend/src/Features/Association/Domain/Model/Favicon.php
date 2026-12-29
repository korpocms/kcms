<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Model;

/**
 * The stored favicon: where its PNG is, and the entity tag of its bytes.
 */
final readonly class Favicon
{
    public function __construct(
        public string $path,
        public string $etag,
    ) {}
}
