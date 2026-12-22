<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks the permission (ADR 027): a session might grant it
 * to an anonymous principal.
 */
final readonly class LinkMailAvailabilityFailure implements Failure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
