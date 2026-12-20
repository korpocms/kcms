<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\AllowList;

/**
 * Finds a cycle in a directed graph given as a list of edges.
 */
final class CycleFinder
{
    private const int VISITING = 1;
    private const int DONE = 2;

    private function __construct() {}

    /**
     * Returns one cycle as a path whose first node is repeated at the end,
     * or null if the graph has no cycle.
     *
     * @param list<array{from: string, to: string}> $edges
     *
     * @return null|list<string>
     */
    public static function find(array $edges): ?array
    {
        $successors = [];
        foreach ($edges as $edge) {
            $successors[$edge['from']][] = $edge['to'];
            $successors[$edge['to']] ??= [];
        }

        $state = [];
        foreach (array_keys($successors) as $node) {
            if (!isset($state[(string) $node])) {
                $path = [];
                $cycle = self::visit((string) $node, $successors, $state, $path);
                if (null !== $cycle) {
                    return $cycle;
                }
            }
        }

        return null;
    }

    /**
     * Depth-first search; a successor that is still being visited closes
     * a cycle.
     *
     * @param array<string, list<string>> $successors
     * @param array<string, int>          $state
     * @param list<string>                $path
     *
     * @return null|list<string>
     */
    private static function visit(string $node, array $successors, array &$state, array &$path): ?array
    {
        $state[$node] = self::VISITING;
        $path[] = $node;

        foreach ($successors[$node] ?? [] as $next) {
            $nextState = $state[$next] ?? null;
            if (self::VISITING === $nextState) {
                $start = array_search($next, $path, true);

                return [...array_slice($path, false === $start ? 0 : $start), $next];
            }
            if (null === $nextState) {
                $cycle = self::visit($next, $successors, $state, $path);
                if (null !== $cycle) {
                    return $cycle;
                }
            }
        }

        array_pop($path);
        $state[$node] = self::DONE;

        return null;
    }
}
