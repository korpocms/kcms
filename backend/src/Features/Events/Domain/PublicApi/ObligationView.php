<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\PublicApi;

/**
 * A Verbindlichkeit, such as hochoffiziell, with its Kürzel.
 */
final readonly class ObligationView
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $abbreviation,
        public int $sortOrder,
    ) {}
}
