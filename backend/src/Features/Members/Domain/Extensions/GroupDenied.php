<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The principal lacks a permission the feature that keeps the fields
 * checks to read them (ADR 027), so the caller does not see the group.
 */
final readonly class GroupDenied implements GroupFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
