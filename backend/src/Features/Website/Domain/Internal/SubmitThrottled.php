<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * Too many messages from the client or overall.
 */
final readonly class SubmitThrottled implements SubmitFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
