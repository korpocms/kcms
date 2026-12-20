<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

// The permission check that FacadeMethodsCheckPermissions looks for.
final readonly class Security
{
    public function require(Permission $permission): void {}
}
