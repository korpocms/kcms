<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The principal lacks the permission to manage updates (ADR 027): a
 * session might grant it to an anonymous principal.
 */
final readonly class CheckForUpdatesDenied implements CheckForUpdatesFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
