<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

/**
 * Entries break their rules; nothing was saved.
 */
final readonly class NavigationInvalid implements StoreNavigationFailure
{
    /**
     * @param non-empty-list<NavigationProblem> $problems
     */
    public function __construct(public array $problems) {}
}
