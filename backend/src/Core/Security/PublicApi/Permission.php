<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * A permission a principal may hold (ADR 027). Features implement it with
 * a backed enum generated from the OpenAPI spec (ADR 029).
 */
interface Permission
{
    /**
     * The stable name in the form <feature>.<action>.
     */
    public function permissionName(): string;
}
