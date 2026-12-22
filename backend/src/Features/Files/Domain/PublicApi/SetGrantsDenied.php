<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The principal is anonymous, when it is true, or may read the directory
 * but not change its grants: that needs write access to its parent, or
 * files.manage for a root (ADR 040).
 */
final readonly class SetGrantsDenied implements SetGrantsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
