<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Model;

/**
 * Too many failed logins: the next attempt is accepted only after the
 * given number of seconds.
 */
final class LoginDelayed extends \RuntimeException
{
    public function __construct(public readonly int $retryAfterSeconds)
    {
        parent::__construct(sprintf('Login delayed for %d seconds.', $retryAfterSeconds));
    }
}
