<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A node below one of the nodes a subtree was read for, the start node
 * itself at depth 0 (ADR 040).
 */
final readonly class SubtreeNode
{
    /**
     * @param int    $depth   the levels below the start node
     * @param string $startId the node the subtree was read for
     */
    public function __construct(
        public Node $node,
        public int $depth,
        public string $startId,
    ) {}
}
