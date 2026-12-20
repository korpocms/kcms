<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * One instance of a unit in a PHP graph: a unit of one feature or core
 * module, an app unit, or a package, with the namespace it covers and
 * the feature it belongs to, if any.
 *
 * The node is the unit's name in Graph::expandedEdges(), so the declared
 * dependencies of the instance are the edges that start at it. A direct
 * unit covers only the classes directly in its namespace.
 */
final readonly class ConcreteUnit
{
    /**
     * @param non-empty-string $namespace
     */
    public function __construct(
        public string $node,
        public string $name,
        public string $namespace,
        public bool $direct,
        public ?string $feature,
    ) {
        if ('' === $node || '' === $name) {
            throw new \InvalidArgumentException('Concrete unit node and name must not be empty.');
        }
    }
}
