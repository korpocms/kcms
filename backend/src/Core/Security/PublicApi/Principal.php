<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * The caller of a request (ADR 027): a user, or an anonymous visitor, with
 * the names of the permissions granted to it and the references of the
 * groups it belongs to (ADR 036). It knows nothing about where they come
 * from; the feature that owns users computes them.
 */
final readonly class Principal
{
    /** @var list<string> */
    public array $permissionNames;

    /** @var list<string> */
    public array $groupReferences;

    /**
     * @param list<string> $permissionNames
     * @param list<string> $groupReferences
     */
    private function __construct(
        public ?UserReference $user,
        array $permissionNames,
        array $groupReferences,
    ) {
        $this->permissionNames = self::sorted($permissionNames);
        $this->groupReferences = self::sorted($groupReferences);
    }

    /**
     * A visitor without a session, holding the given permissions, which
     * are those always granted (ADR 027). It belongs to no group.
     *
     * @param list<string> $permissionNames
     */
    public static function anonymous(array $permissionNames = []): self
    {
        return new self(null, $permissionNames, []);
    }

    /**
     * @param list<string> $permissionNames
     * @param list<string> $groupReferences
     */
    public static function user(UserReference $user, array $permissionNames, array $groupReferences = []): self
    {
        return new self($user, $permissionNames, $groupReferences);
    }

    /**
     * The same caller, also holding the given permissions.
     *
     * @param list<string> $permissionNames
     */
    public function withPermissions(array $permissionNames): self
    {
        return new self($this->user, [...$this->permissionNames, ...$permissionNames], $this->groupReferences);
    }

    public function isAnonymous(): bool
    {
        return null === $this->user;
    }

    public function holds(Permission $permission): bool
    {
        return in_array($permission->permissionName(), $this->permissionNames, true);
    }

    public function belongsTo(Group $group): bool
    {
        return in_array($group->groupReference(), $this->groupReferences, true);
    }

    /**
     * @param list<string> $values
     *
     * @return list<string>
     */
    private static function sorted(array $values): array
    {
        $values = array_values(array_unique($values));
        sort($values);

        return $values;
    }
}
