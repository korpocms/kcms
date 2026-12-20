<?php

declare(strict_types=1);

namespace Kcms\Core\PluginDiscovery\Internal;

final readonly class EntryLoader
{
    public function load(string $entryFile): void
    {
        // Allowed: plugin discovery loads plugin entry files.
        require_once $entryFile;
    }
}
