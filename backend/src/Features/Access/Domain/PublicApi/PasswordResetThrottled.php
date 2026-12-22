<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * Too many reset requests from the client address.
 */
final readonly class PasswordResetThrottled implements RequestPasswordResetFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
