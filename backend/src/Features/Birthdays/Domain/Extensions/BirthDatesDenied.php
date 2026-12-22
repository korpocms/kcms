<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\Extensions;

/**
 * The principal lacks a permission the feature that owns members checks
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class BirthDatesDenied implements BirthDatesFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
