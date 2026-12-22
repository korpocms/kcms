<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks the permission to run jobs (ADR 027): a session
 * might grant it to an anonymous principal.
 */
final readonly class RunDueJobsFailure implements Failure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
