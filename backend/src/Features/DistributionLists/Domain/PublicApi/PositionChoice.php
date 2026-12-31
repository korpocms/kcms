<?php

declare(strict_types=1);

namespace Kcms\Features\DistributionLists\Domain\PublicApi;

/**
 * A position a Verteiler can be given a rule for.
 */
final readonly class PositionChoice
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
