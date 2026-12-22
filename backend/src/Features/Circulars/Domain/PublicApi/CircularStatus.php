<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * A status recipients can be chosen by, with the number of its current
 * members, address or not.
 */
final readonly class CircularStatus
{
    public function __construct(
        public string $id,
        public string $name,
        public int $memberCount,
    ) {}
}
