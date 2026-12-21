<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * The principal lacks a permission the feature that keeps the fields
 * checks to change them (ADR 027): a session might grant it to an
 * anonymous principal.
 */
final readonly class SaveFieldsDenied implements SaveMemberFieldsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
