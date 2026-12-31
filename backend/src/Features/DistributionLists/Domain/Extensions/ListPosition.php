<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\Extensions;

/**
 * A position a Verteiler can have a rule for. An archived one can no
 * longer be assigned, but whoever held it last may still hold it today.
 */
final readonly class ListPosition
{
    public function __construct(
        public string $id,
        public string $name,
        public bool $isArchived,
    ) {}
}
