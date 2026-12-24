<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The principal lacks the permission to read the health figures
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class HealthDenied implements HealthFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
