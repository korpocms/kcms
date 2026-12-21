<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks the permission that authorizes the delegation
 * (ADR 027), so nothing was lent and the call did not run. Answered like
 * RequireFailure: 401 when the principal is anonymous, 403 otherwise.
 */
final readonly class DelegateFailure implements Failure
{
    public function __construct(
        public Permission $permission,
        public bool $principalIsAnonymous,
    ) {}
}
