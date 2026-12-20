<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

final readonly class PluginBoot
{
    public function boot(string $file): void
    {
        // Forbidden: includes outside PluginDiscovery/Internal.
        include $file;

        require $file;
    }
}
