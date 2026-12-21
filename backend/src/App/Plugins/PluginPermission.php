<?php

declare(strict_types=1);

namespace Kcms\App\Plugins;

use Kcms\Core\Security\PublicApi\Permission;

/**
 * A permission a plugin declared, adapted to the core's Permission
 * (ADR 027). Its name starts with the plugin ID.
 */
final readonly class PluginPermission implements Permission
{
    public function __construct(
        public string $name,
        public string $label,
        public string $description,
        public bool $visitorGrantable,
    ) {}

    public function permissionName(): string
    {
        return $this->name;
    }
}
