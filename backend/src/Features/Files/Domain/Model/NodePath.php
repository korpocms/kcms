<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A node with its ancestors and the grants of every directory among them
 * (ADR 040), as one recursive query reads them.
 */
final readonly class NodePath
{
    /**
     * @param non-empty-list<Node>                $nodes  from the root down, ending with the node itself
     * @param array<string, array<string, Level>> $grants the level by group reference, by directory ID
     */
    public function __construct(
        public array $nodes,
        public array $grants,
    ) {}

    public function node(): Node
    {
        return $this->nodes[count($this->nodes) - 1] ?? throw new Unrecoverable('a node path ends with its node');
    }

    /**
     * The path of names from the root down, such as "/Bierwart/2026", for
     * the activity log and for lists of what a group may use.
     */
    public function label(): string
    {
        return '/'.implode('/', array_map(static fn (Node $node): string => $node->name->value(), $this->nodes));
    }

    /**
     * The directories whose grants decide access to the node: every one
     * from the root down to the node's directory, the node itself
     * included if it is a directory.
     *
     * @return list<PathStep>
     */
    public function steps(): array
    {
        return $this->stepsOf($this->node()->isDirectory() ? $this->nodes : array_slice($this->nodes, 0, -1));
    }

    /**
     * The directories from the root down to the node's parent; empty for a
     * root. Write on them is what changing the node itself needs.
     *
     * @return list<PathStep>
     */
    public function parentSteps(): array
    {
        return $this->stepsOf(array_slice($this->nodes, 0, -1));
    }

    /**
     * @param list<Node> $directories
     *
     * @return list<PathStep>
     */
    private function stepsOf(array $directories): array
    {
        return array_map(fn (Node $directory): PathStep => new PathStep($directory->id, $this->grants[$directory->id] ?? []), $directories);
    }
}
