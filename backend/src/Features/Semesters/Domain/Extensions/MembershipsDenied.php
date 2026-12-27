<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Extensions;

/**
 * The principal is anonymous (ADR 027): a session would allow it.
 */
final readonly class MembershipsDenied implements MembershipsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
