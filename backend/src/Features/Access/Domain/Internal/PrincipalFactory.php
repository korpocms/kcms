<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Extensions\SourceGrants;
use Kcms\Features\Access\Domain\Model\User;

/**
 * Computes the permission names and groups of a principal (ADR 027,
 * ADR 036). Every principal holds the always-granted permissions; a user
 * adds those of the permission sources and those its groups grant, with
 * the permissions they imply, and an administrator holds every registered
 * permission. Source permissions that are not registered, for
 * example of a removed plugin, are ignored.
 */
final readonly class PrincipalFactory
{
    /**
     * @param list<string>                $registered    the names of all registered permissions
     * @param list<string>                $alwaysGranted the names every principal holds
     * @param list<PermissionSource>      $sources
     * @param array<string, list<string>> $implied       the names each permission implies, by name
     */
    public function __construct(
        private array $registered,
        private array $alwaysGranted,
        private GroupPermissionService $groupPermissions,
        private array $sources = [],
        private array $implied = [],
    ) {}

    public function visitor(): Principal
    {
        return Principal::anonymous($this->alwaysGranted);
    }

    public function user(User $user): Principal
    {
        return $this->principal($user, $this->grants($user));
    }

    /**
     * The principal of the user with grants from grants().
     */
    public function principal(User $user, SourceGrants $grants): Principal
    {
        $permissions = null === $user->adminAt
            ? [...$this->alwaysGranted, ...$this->withImplied(array_values(array_intersect($grants->permissionNames, $this->registered)))]
            : $this->registered;

        return Principal::user(
            new UserReference($user->id),
            $permissions,
            array_map(static fn (NamedGroup $group): string => $group->reference, $grants->groups),
        );
    }

    /**
     * What all sources and the user's groups grant the user, groups
     * without duplicates and ordered by display name.
     */
    public function grants(User $user): SourceGrants
    {
        $permissions = [];
        $groups = [];
        foreach ($this->sources as $source) {
            $grants = $source->grantsFor($user->id);
            $permissions = [...$permissions, ...$grants->permissionNames];
            foreach ($grants->groups as $group) {
                $groups[$group->reference] = $group;
            }
        }
        usort($groups, static fn (NamedGroup $a, NamedGroup $b): int => strnatcasecmp($a->displayName, $b->displayName));
        $permissions = [...$permissions, ...$this->groupPermissions->grantedTo(array_map(static fn (NamedGroup $group): string => $group->reference, $groups))];

        return new SourceGrants(array_values(array_unique($permissions)), $groups);
    }

    /**
     * @param list<string> $names
     *
     * @return list<string>
     */
    private function withImplied(array $names): array
    {
        $implied = array_map(fn (string $name): array => $this->implied[$name] ?? [], $names);

        return [...$names, ...array_merge(...$implied)];
    }
}
