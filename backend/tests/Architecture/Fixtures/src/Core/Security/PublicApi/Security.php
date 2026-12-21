<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

// The permission check that FacadeMethodsCheckPermissions looks for, and
// the delegation that OnlyWorkflowsDelegatePermissions restricts.
final readonly class Security
{
    public function require(Permission $permission): void {}

    /**
     * @param list<Permission> $grants
     */
    public function delegate(Permission $requires, array $grants, \Closure $call): mixed
    {
        return $call();
    }
}
