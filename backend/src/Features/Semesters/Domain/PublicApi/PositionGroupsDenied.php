<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * The principal is anonymous (ADR 027): a session would allow it.
 */
final readonly class PositionGroupsDenied implements PositionGroupsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
