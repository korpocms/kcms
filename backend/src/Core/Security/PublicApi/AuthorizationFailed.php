<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * Transitional (ADR 037): carries a failed permission check from the
 * facades and workflows that do not return failures yet to the API
 * router, which answers it with 401 when the principal is anonymous and
 * with 403 otherwise (ADR 032). It goes away once every feature hands
 * RequireFailure to its controller.
 */
final class AuthorizationFailed extends \RuntimeException
{
    public function __construct(
        public readonly string $permissionName,
        public readonly bool $principalIsAnonymous,
    ) {
        parent::__construct(sprintf('The principal lacks the permission "%s".', $permissionName));
    }

    /**
     * Throws the failure of Security::require(), if there is one.
     */
    public static function throwIf(?RequireFailure $failure): void
    {
        if (null !== $failure) {
            throw new self($failure->permission->permissionName(), $failure->principalIsAnonymous);
        }
    }

    public static function fromDelegateFailure(DelegateFailure $failure): self
    {
        return new self($failure->permission->permissionName(), $failure->principalIsAnonymous);
    }
}
