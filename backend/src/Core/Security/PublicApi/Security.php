<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Psr\Log\LoggerInterface;

/**
 * The permission check of one request (ADR 027). App/Composition creates
 * it per request and authenticates it once with the request's principal
 * before any feature code runs; facades then call require() before they
 * read protected data or change data. Until then the principal is
 * anonymous without permissions.
 */
final class Security
{
    private ?Principal $principal = null;

    public function __construct(private readonly LoggerInterface $logger) {}

    /**
     * Sets the principal of the request. It can be set only once, so
     * feature code cannot replace it.
     *
     * @throws \LogicException if the principal is already set
     */
    public function authenticate(Principal $principal): void
    {
        if (null !== $this->principal) {
            throw new \LogicException('The principal of this request is already set.');
        }
        $this->principal = $principal;
    }

    public function principal(): Principal
    {
        return $this->principal ?? Principal::anonymous();
    }

    /**
     * @throws AuthorizationFailed if the principal lacks the permission
     */
    public function require(Permission $permission): void
    {
        $principal = $this->principal();
        if ($principal->holds($permission)) {
            return;
        }

        // The user reference is the only personal data logged (ADR 027).
        $this->logger->warning('Permission denied', [
            'permission' => $permission->permissionName(),
            'user' => $principal->user?->value,
        ]);

        throw new AuthorizationFailed($permission->permissionName(), $principal->isAnonymous());
    }

    /**
     * Runs the call while the principal also holds the granted
     * permissions, if it holds the required one (ADR 027). Only app
     * workflows delegate (ARCH-29): a use case that one permission
     * authorizes lends the steps in other features exactly the
     * permissions they check. A step that needs a permission not granted
     * here fails as usual. The grants end when the call returns or throws.
     *
     * @template T
     *
     * @param list<Permission> $grants never reserved for administrators
     * @param \Closure(): T    $call
     *
     * @return T
     *
     * @throws AuthorizationFailed if the principal lacks the required permission
     * @throws \LogicException     if a granted permission is reserved for administrators
     */
    public function delegate(Permission $requires, array $grants, \Closure $call): mixed
    {
        $this->require($requires);
        $names = [];
        foreach ($grants as $grant) {
            if ($grant->isAdminOnly()) {
                throw new \LogicException("The permission {$grant->permissionName()} is reserved for administrators and cannot be delegated.");
            }
            $names[] = $grant->permissionName();
        }
        foreach ($grants as $grant) {
            $names = [...$names, ...array_map(static fn (Permission $implied): string => $implied->permissionName(), $grant->implies())];
        }
        $names = array_values(array_unique($names));

        $principal = $this->principal;
        $this->principal = $this->principal()->withPermissions($names);
        $this->logger->info('Permissions delegated', [
            'requires' => $requires->permissionName(),
            'grants' => $names,
            'user' => $principal?->user?->value,
        ]);

        try {
            return $call();
        } finally {
            $this->principal = $principal;
        }
    }
}
