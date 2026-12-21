<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Too many failed logins for the account or the client address.
 */
final class LoginThrottled extends \RuntimeException
{
    public function __construct(public readonly int $retryAfterSeconds)
    {
        parent::__construct(sprintf('Login throttled for %d seconds.', $retryAfterSeconds));
    }
}
