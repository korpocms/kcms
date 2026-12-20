<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use KcmsPlugin\Gallery\GalleryPlugin;

// Forbidden: first-party code references a plugin class (ARCH-10).
final readonly class GalleryAdapter
{
    public function __construct(public GalleryPlugin $plugin) {}
}
