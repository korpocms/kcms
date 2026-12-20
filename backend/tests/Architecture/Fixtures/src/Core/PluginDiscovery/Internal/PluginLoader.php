<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\Internal;

use KcmsPlugin\Gallery\GalleryPlugin;

// Allowed: PluginDiscovery Internal references plugin classes.
final readonly class PluginLoader
{
    public function __construct(public GalleryPlugin $plugin) {}
}
