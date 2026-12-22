<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Extensions;

/**
 * The principal lacks a permission the feature that owns semesters
 * checks (ADR 027): a session might grant it to an anonymous principal.
 */
final readonly class SemestersDenied implements SemestersFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
