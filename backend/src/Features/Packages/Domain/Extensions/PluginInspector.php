<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * Reads and checks a plugin directory before the plugin is enabled
 * (ADR 013): its manifest and its requirements. App implements it with
 * the core plugin discovery, which the feature cannot use.
 */
interface PluginInspector
{
    /**
     * @throws PluginInspectionFailed if the manifest is invalid or a requirement is not met
     */
    public function inspect(string $directory): PluginDescription;
}
