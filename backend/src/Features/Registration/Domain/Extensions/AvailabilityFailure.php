<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The principal lacks a permission the feature that owns accounts checks
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class AvailabilityFailure implements Failure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
