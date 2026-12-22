<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class StatusChangesBetweenDenied implements StatusChangesBetweenFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
