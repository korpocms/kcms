<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * The plugins that registered in this request, with what the app needs to
 * load their frontend bundles (ADR 012). App implements it with the plugin
 * runtime.
 */
interface PluginFrontends
{
    /**
     * @return list<PluginFrontend> ordered by plugin ID
     */
    public function registeredPlugins(): array;
}
