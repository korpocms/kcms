<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class MemberRefsDenied implements MemberRefsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
