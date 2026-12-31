<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * A member status a Verteiler can have a rule for.
 */
final readonly class ListStatus
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
