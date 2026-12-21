<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * A permission a principal may hold (ADR 027). Features implement it with
 * a backed enum generated from the OpenAPI spec (ADR 029); plugin
 * permissions are adapted to it by app.
 */
interface Permission
{
    /**
     * The stable name in the form <feature>.<action> or <plugin-id>.<action>.
     */
    public function permissionName(): string;

    /**
     * The name the administration shows, in the user's language.
     */
    public function label(): string;

    /**
     * What it allows, in one sentence in the user's language.
     */
    public function description(): string;

    /**
     * Whether only administrators hold it, so no group can be granted it.
     */
    public function isAdminOnly(): bool;

    /**
     * The permissions of the same feature or plugin that holding it
     * includes, directly or through another, such as viewing for managing.
     *
     * @return list<Permission>
     */
    public function implies(): array;
}
