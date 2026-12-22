<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks the permission (ADR 027). Core Http answers it with
 * 401 when the principal is anonymous, because a session might grant the
 * permission, and with 403 otherwise (ADR 032).
 */
final readonly class RequireFailure implements Failure
{
    public function __construct(
        public Permission $permission,
        public bool $principalIsAnonymous,
    ) {}
}
