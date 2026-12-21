<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\PluginRecord;

/**
 * The installed plugins in the registry of installed packages.
 */
interface PluginRegistry
{
    /**
     * @return list<PluginRecord> ordered by ID
     */
    public function all(): array;

    public function find(string $id): ?PluginRecord;

    /**
     * Adds the plugin or replaces the record with its ID.
     */
    public function save(PluginRecord $plugin): void;
}
