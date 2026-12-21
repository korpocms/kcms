<?php

declare(strict_types=1);

namespace Kcms\App\Composition;

use Kcms\Features\Packages\Domain\Extensions\PluginFrontends;

/**
 * The plugin runtime as the Packages feature's view of registered
 * plugins, resolved on first use: the runtime needs the Packages facade,
 * which needs this view. Without a runtime, no plugin registered.
 */
final readonly class LazyPluginFrontends implements PluginFrontends
{
    /**
     * @param \Closure(): ?PluginFrontends $runtime
     */
    public function __construct(private \Closure $runtime) {}

    public function registeredPlugins(): array
    {
        return ($this->runtime)()?->registeredPlugins() ?? [];
    }
}
