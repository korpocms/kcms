<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * Entries break their rules; nothing was saved.
 */
final readonly class SaveNavigationInvalid implements SaveNavigationFailure
{
    /**
     * @param list<NavigationEntryProblem> $problems
     */
    public function __construct(public array $problems) {}
}
