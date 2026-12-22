<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The principal is anonymous (ADR 027): a session would allow it.
 */
final readonly class StatusGroupsDenied implements StatusGroupsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
