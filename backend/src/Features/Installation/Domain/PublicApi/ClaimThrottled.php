<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

/**
 * Too many wrong setup codes: the next attempt is accepted only after the
 * given number of seconds.
 */
final readonly class ClaimThrottled implements ClaimFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
