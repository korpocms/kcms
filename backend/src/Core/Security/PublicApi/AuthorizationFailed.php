<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * The principal lacks a permission (ADR 027). Core Http answers it with
 * 401 when the principal is anonymous, because a session might grant the
 * permission, and with 403 otherwise (ADR 032).
 */
final class AuthorizationFailed extends \RuntimeException
{
    public function __construct(
        public readonly string $permissionName,
        public readonly bool $principalIsAnonymous,
    ) {
        parent::__construct(sprintf('The principal lacks the permission "%s".', $permissionName));
    }
}
