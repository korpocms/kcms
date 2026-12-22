<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Model;

/**
 * A member's link to the Leibbursch since a day of the form YYYY-MM-DD.
 * Members are references to the feature that owns them.
 */
final readonly class LeibburschLink
{
    public function __construct(
        public string $memberRef,
        public string $leibburschRef,
        public string $since,
    ) {}
}
