<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

/**
 * The principal lacks the permission to run jobs (ADR 027): a session
 * might grant it to an anonymous principal.
 */
final readonly class RunJobsDenied implements RunJobsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
