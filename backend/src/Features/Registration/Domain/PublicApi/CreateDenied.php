<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * The principal lacks registration.requests.manage or a permission the
 * features that own accounts and members check (ADR 027): a session
 * might grant it to an anonymous principal.
 */
final readonly class CreateDenied implements CreateFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
