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
        public bool $alwaysGranted,
    ) {}

    public function permissionName(): string
    {
        return $this->name;
    }

    public function label(): string
    {
        return $this->label;
    }

    public function description(): string
    {
        return $this->description;
    }

    /**
     * Plugins cannot reserve permissions for administrators; groups can
     * be granted every plugin permission that is not always granted.
     */
    public function isAdminOnly(): bool
    {
        return false;
    }

    public function implies(): array
    {
        return [];
    }
}
