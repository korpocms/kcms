<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * A Verteiler a circular can go to, with the number of its current
 * members, address or not.
 */
final readonly class CircularList
{
    public function __construct(
        public string $id,
        public string $name,
        public ?string $description,
        public int $memberCount,
    ) {}
}
