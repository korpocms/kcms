<?php

declare(strict_types=1);

namespace Kcms\Features\Birthdays\Domain\PublicApi;

/**
 * The principal lacks a permission the feature that owns members checks
 * (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class BirthdaysBetweenDenied implements BirthdaysBetweenFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
