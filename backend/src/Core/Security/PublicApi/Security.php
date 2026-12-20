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
}
