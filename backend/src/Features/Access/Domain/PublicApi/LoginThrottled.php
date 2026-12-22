<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Too many failed logins for the account or the client address.
 */
final readonly class LoginThrottled implements LoginFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
