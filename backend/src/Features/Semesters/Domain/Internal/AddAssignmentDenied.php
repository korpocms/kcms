<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Internal;

/**
 * The principal lacks a permission the feature that owns members checks
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class AddAssignmentDenied implements AddAssignmentFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
