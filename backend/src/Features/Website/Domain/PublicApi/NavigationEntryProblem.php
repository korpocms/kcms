<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * One problem of an entry to save, for the editor to show at its field.
 */
final readonly class NavigationEntryProblem
{
    /**
     * @param int $index the position of the entry, from 0
     */
    public function __construct(
        public int $index,
        public NavigationEntryProblemKind $kind,
    ) {}
}
