<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Domain\Extensions;

/**
 * A member's ID and display name.
 */
final readonly class DirectoryMember
{
    public function __construct(
        public string $id,
        public string $name,
    ) {}
}
