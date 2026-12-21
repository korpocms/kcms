<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * A navigation entry of a plugin.
 */
final readonly class PluginNavigationView
{
    public function __construct(
        public string $label,
        public string $path,
    ) {}
}
