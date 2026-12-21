<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * A plugin to load in this request and its directory.
 */
final readonly class EnabledPlugin
{
    public function __construct(
        public string $id,
        public string $version,
        public string $directory,
    ) {}
}
