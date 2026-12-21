<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\PublicApi;

/**
 * The principal lacks registration.requests.manage or a permission the
 * feature that owns members checks (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class MemberChoicesDenied implements MemberChoicesFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
