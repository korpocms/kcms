<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Psr\Log\LoggerInterface;

/**
 * The permission check of one request (ADR 027). App/Composition creates
 * it per request and authenticates it once with the request's principal
 * before any feature code runs; facades then call require() before they
 * read protected data or change data, and return its failure. Until then the principal is
 * anonymous without permissions.
 */
final class Security
{
    private ?Principal $principal = null;

    public function __construct(private readonly LoggerInterface $logger) {}

    /**
     * Sets the principal of the request. It can be set only once, so
     * feature code cannot replace it.
     */
    public function authenticate(Principal $principal): void
    {
        if (null !== $this->principal) {
            throw new Unrecoverable('the principal of a request is set only once, by App/Composition');
        }
        $this->principal = $principal;
    }

    public function principal(): Principal
    {
        return $this->principal ?? Principal::anonymous();
    }

    /**
     * Null if the principal holds the permission.
     */
    #[\NoDiscard]
    public function require(Permission $permission): ?RequireFailure
    {
        $principal = $this->principal();
        if ($principal->holds($permission)) {
            return null;
        }

        // The user reference is the only personal data logged (ADR 027).
        $this->logger->warning('Permission denied', [
            'permission' => $permission->permissionName(),
            'user' => $principal->user?->value,
        ]);

        return new RequireFailure($permission, $principal->isAnonymous());
    }

    /**
     * Runs the call while the principal also holds the granted
     * permissions, if it holds the required one (ADR 027). Only app
     * workflows delegate (ARCH-29): a use case that one permission
     * authorizes lends the steps in other features exactly the
     * permissions they check. A step that needs a permission not granted
     * here fails as usual. The grants end when the call returns or throws.
     * Without the required permission the call does not run.
     *
     * @template T
     *
     * @param list<Permission> $grants never reserved for administrators
     * @param \Closure(): T    $call
     *
     * @return DelegateFailure|T
     */
    #[\NoDiscard]
    public function delegate(Permission $requires, array $grants, \Closure $call): mixed
    {
        $denied = $this->require($requires);
        if (null !== $denied) {
            return new DelegateFailure($denied->permission, $denied->principalIsAnonymous);
        }
        $names = [];
        foreach ($grants as $grant) {
            if ($grant->isAdminOnly()) {
                throw new Unrecoverable("the workflow lends only permissions that are not reserved for administrators, not {$grant->permissionName()}");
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
