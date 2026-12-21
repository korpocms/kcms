<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;

/**
 * Computes the permission names of a principal from roles (ADR 027,
 * ADR 030). Every principal holds the Visitor role's permissions, limited
 * to those grantable to visitors. The Administrator role holds every
 * registered permission (ADR 030). Stored names that are no longer
 * registered, for example of a removed permission, grant nothing.
 */
final readonly class PrincipalFactory
{
    /**
     * @param list<string> $registered       the names of all registered permissions
     * @param list<string> $visitorGrantable the names that may be granted to the Visitor role
     */
    public function __construct(
        private array $registered,
        private array $visitorGrantable,
    ) {}

    public function visitor(?Role $visitorRole): Principal
    {
        return Principal::anonymous($this->visitorNames($visitorRole));
    }

    /**
     * @param list<Role> $roles the user's own roles
     */
    public function user(string $userId, ?Role $visitorRole, array $roles): Principal
    {
        $names = $this->visitorNames($visitorRole);
        foreach ($roles as $role) {
            if (BuiltinRole::Administrator === $role->builtin) {
                return Principal::user(new UserReference($userId), $this->registered);
            }
            $names = [...$names, ...array_values(array_intersect($role->permissionNames, $this->registered))];
        }

        return Principal::user(new UserReference($userId), $names);
    }

    /**
     * @return list<string>
     */
    private function visitorNames(?Role $visitorRole): array
    {
        if (null === $visitorRole) {
            return [];
        }

        return array_values(array_intersect($visitorRole->permissionNames, $this->registered, $this->visitorGrantable));
    }
}
