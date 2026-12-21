<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Extensions\PluginDescription;
use Kcms\Features\Packages\Domain\Extensions\PluginInspectionFailed;
use Kcms\Features\Packages\Domain\Extensions\PluginInspector;
use Kcms\Features\Packages\Domain\Model\PluginRecord;
use Kcms\Features\Packages\Domain\Ports\PluginRegistry;

/**
 * The registry, and an inspector that reads only the manifest's id and
 * version.
 */
final class InMemoryPluginRegistry implements PluginRegistry, PluginInspector
{
    /** @var array<string, PluginRecord> */
    public array $records = [];

    public function all(): array
    {
        ksort($this->records);

        return array_values($this->records);
    }

    public function find(string $id): ?PluginRecord
    {
        return $this->records[$id] ?? null;
    }

    public function save(PluginRecord $plugin): void
    {
        $this->records[$plugin->id] = $plugin;
    }

    public function inspect(string $directory): PluginDescription
    {
        $manifest = json_decode((string) @file_get_contents($directory.'/kcms-package.json'), true);
        if (!is_array($manifest) || !is_string($manifest['id'] ?? null) || !is_string($manifest['version'] ?? null)) {
            throw new PluginInspectionFailed('No manifest in '.$directory);
        }

        return new PluginDescription($manifest['id'], $manifest['version'], 'Test\Migrations', $directory.'/backend/migrations');
    }
}
