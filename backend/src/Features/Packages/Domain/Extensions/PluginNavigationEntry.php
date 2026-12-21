<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Extensions;

/**
 * A navigation entry a plugin registered.
 */
final readonly class PluginNavigationEntry
{
    /**
     * @param null|string $permission the name of the permission a user needs to see it
     */
    public function __construct(
        public string $label,
        public string $path,
        public ?string $permission,
    ) {}
}
