<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * One block of a page as it is stored (ADR 023). Its type and attributes
 * may be anything until BlockValidator has checked them, and a stored
 * type may be unknown to this release.
 */
final readonly class Block
{
    /**
     * @param string               $id         stays the same while the block is edited or moved
     * @param string               $type       namespaced and versioned, such as "core/text/v1"
     * @param array<string, mixed> $attributes the values by the name of their field
     * @param list<self>           $children   always empty until blocks can be nested
     */
    public function __construct(
        public string $id,
        public string $type,
        public array $attributes,
        public array $children = [],
    ) {}
}
