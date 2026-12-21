<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Features\Packages\Domain\Extensions\PluginNavigationEntry;

/**
 * The checked contributions of one plugin.
 */
final readonly class PluginContributions
{
    /**
     * @param list<PluginOperation>       $operations
     * @param list<PluginPermission>      $permissions
     * @param list<PluginNavigationEntry> $navigation
     */
    public function __construct(
        public array $operations,
        public array $permissions,
        public array $navigation,
    ) {}
}
