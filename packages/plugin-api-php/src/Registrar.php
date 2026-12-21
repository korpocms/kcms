<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * Records the contributions of one plugin (ADR 011). Invalid
 * contributions throw \InvalidArgumentException, which marks the plugin
 * failed.
 */
interface Registrar
{
    /**
     * Adds an API operation, mounted at
     * POST /api/plugins/<plugin-id>/<operation> (ADR 032). It runs only if
     * the caller holds the permission; with null, everyone may call it.
     *
     * The handler receives the request and returns the JSON object of the
     * 200 response. It throws PluginError for an error response.
     *
     * @param string                                        $operation  "v<n>/<area>.<operation>", such as "v1/notes.list"
     * @param null|string                                   $permission a permission this plugin declares with permission()
     * @param callable(PluginRequest): array<string, mixed> $handler
     */
    public function apiOperation(string $operation, ?string $permission, callable $handler): void;

    /**
     * Declares a permission (ADR 027). Its name starts with the plugin ID
     * and a dot, such as "example.notes.read". Administrators hold it
     * implicitly; others get it granted.
     *
     * @param bool $alwaysGranted whether every caller holds it, visitors without a session included
     */
    public function permission(string $name, string $label, string $description, bool $alwaysGranted = false): void;

    /**
     * Adds an entry to the navigation of the app. The path lies below
     * "/plugins/<plugin-id>", the plugin's routes in the app. The entry is
     * shown only to users who hold the permission, if one is given.
     */
    public function navigation(string $label, string $path, ?string $permission = null): void;
}
