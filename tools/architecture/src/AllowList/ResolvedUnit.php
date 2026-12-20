<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * The unit a file belongs to, with the feature or core module it is in.
 */
final readonly class ResolvedUnit
{
    public function __construct(
        public string $unitId,
        public ?string $feature,
        public ?string $core,
    ) {}
}
