<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\Internal;

/**
 * Too many reset requests from the client address: the next one is
 * accepted only after the given number of seconds.
 */
final readonly class ResetDelayed implements RequestResetFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
