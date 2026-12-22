<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * Searching groups needs a session; the principal is anonymous when it is
 * true.
 */
final readonly class SearchGroupsDenied implements SearchGroupsFailure
{
    public function __construct(public bool $principalIsAnonymous) {}
}
