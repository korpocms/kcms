<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A page of the nodes a search found, and how many it found in all.
 */
final readonly class NodeSearchPage
{
    /**
     * @param list<Node> $nodes
     */
    public function __construct(
        public array $nodes,
        public int $total,
    ) {}
}
