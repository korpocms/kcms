<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * Too many messages from the client or overall; nothing was sent.
 */
final readonly class SubmitContactThrottled implements SubmitContactFailure
{
    public function __construct(public int $retryAfterSeconds) {}
}
