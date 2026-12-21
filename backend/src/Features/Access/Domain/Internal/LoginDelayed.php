<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Too many failed logins: the next attempt is accepted only after the
 * given number of seconds.
 */
final readonly class LoginDelayed implements LoginFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
