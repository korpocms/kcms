<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A directory on the path above another, for the breadcrumbs.
 */
final readonly class CrumbView
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
