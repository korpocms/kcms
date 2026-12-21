<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * Too many wrong setup codes: the next attempt is accepted only after the
 * given number of seconds.
 */
final class SetupCodeThrottled extends \RuntimeException
{
    public function __construct(public readonly int $retryAfterSeconds, ?\Throwable $previous = null)
    {
        parent::__construct(sprintf('Setup code attempts delayed for %d seconds.', $retryAfterSeconds), 0, $previous);
    }
}
