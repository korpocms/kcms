<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * The principal lacks registration.requests.manage or a permission the
 * feature that owns members checks (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class StatusChoicesDenied implements StatusChoicesFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
