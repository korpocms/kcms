<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Extensions;

/**
 * A member's ID and display name, and whether they left or died.
 */
final readonly class DirectoryMember
{
    public function __construct(
        public string $id,
        public string $name,
        public bool $isFormer,
    ) {}
}
