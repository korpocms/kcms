<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * The caller of a request (ADR 027): a user, or an anonymous visitor, with
 * the names of the permissions granted to it. It knows nothing about
 * roles; the feature that owns users computes the names.
 */
final readonly class Principal
{
    /** @var list<string> */
    public array $permissionNames;

    /**
     * @param list<string> $permissionNames
     */
    private function __construct(
        public ?UserReference $user,
        array $permissionNames,
    ) {
        $names = array_values(array_unique($permissionNames));
        sort($names);
        $this->permissionNames = $names;
    }

    /**
     * A visitor without a session, holding the given permissions, which
     * are those of the Visitor role (ADR 030).
     *
     * @param list<string> $permissionNames
     */
    public static function anonymous(array $permissionNames = []): self
    {
        return new self(null, $permissionNames);
    }

    /**
     * @param list<string> $permissionNames
     */
    public static function user(UserReference $user, array $permissionNames): self
    {
        return new self($user, $permissionNames);
    }

    public function isAnonymous(): bool
    {
        return null === $this->user;
    }

    public function holds(Permission $permission): bool
    {
        return in_array($permission->permissionName(), $this->permissionNames, true);
    }
}
