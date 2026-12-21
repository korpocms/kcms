<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * The caller as the frontend sees it: the logged-in user, or no user, and
 * the granted permission names, which control UI visibility only
 * (ADR 027).
 */
final readonly class CurrentSession
{
    /**
     * @param list<string> $permissionNames
     */
    public function __construct(
        public ?SessionUser $user,
        public array $permissionNames,
    ) {}
}
