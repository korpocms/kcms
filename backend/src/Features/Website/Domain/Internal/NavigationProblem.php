<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Internal;

final readonly class NavigationProblem
{
    /**
     * @param int $index the position of the entry, from 0
     */
    public function __construct(
        public int $index,
        public NavigationProblemKind $kind,
    ) {}
}
