<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\TextMatching\PublicApi\TextNormalizer;
use Kcms\Features\Files\Domain\Model\Access;
use Kcms\Features\Files\Domain\Model\DirectoryWithGrants;
use Kcms\Features\Files\Domain\Model\PathStep;

/**
 * The directories a principal may read, with their paths, built once per
 * search from every directory and its grants (ADR 044).
 *
 * Access follows the path rule of PathAccess: a directory is readable if
 * its parent is and its own grants let the principal read. The tree asks
 * PathAccess for each directory, parents first, and reuses the parent's
 * result instead of evaluating the whole path again. A directory below
 * one the principal may not read is never readable, whatever it grants.
 * Managers read every directory.
 */
final class ReadableTree
{
    /** @var array<string, string> the normalized name by directory ID, filled on demand */
    private array $normalized = [];

    /**
     * @param list<string>                $order   the readable directories, every parent before its children
     * @param array<string, ?string>      $parents the parent by readable directory ID
     * @param array<string, list<string>> $paths   the names from the root down, by readable directory ID
     */
    private function __construct(
        private readonly array $order,
        private readonly array $parents,
        private readonly array $paths,
    ) {}

    /**
     * @param list<DirectoryWithGrants> $directories every directory of the Dateiablage
     */
    public static function build(array $directories, Principal $principal, bool $isManager): self
    {
        $children = [];
        foreach ($directories as $directory) {
            $children[$directory->parentId ?? ''][] = $directory;
        }
        $order = [];
        $parents = [];
        $paths = [];
        $queue = $children[''] ?? [];
        // Breadth first from the roots: a directory is visited only after its parent was found readable.
        for ($next = 0; $next < count($queue); ++$next) {
            $directory = $queue[$next];
            $own = PathAccess::evaluate([new PathStep($directory->id, $directory->grants)], $principal, $isManager);
            if (Access::None === $own || isset($paths[$directory->id])) {
                continue;
            }
            $order[] = $directory->id;
            $parents[$directory->id] = $directory->parentId;
            $paths[$directory->id] = [...(null === $directory->parentId ? [] : $paths[$directory->parentId] ?? []), $directory->name];
            array_push($queue, ...$children[$directory->id] ?? []);
        }

        return new self($order, $parents, $paths);
    }

    /**
     * The directories the principal may read, every parent before its
     * children.
     *
     * @return list<string>
     */
    public function readableIds(): array
    {
        return $this->order;
    }

    /**
     * The parent of a readable directory; null for a root or a directory
     * the principal may not read.
     */
    public function parentOf(string $id): ?string
    {
        return $this->parents[$id] ?? null;
    }

    public function isReadable(string $id): bool
    {
        return isset($this->paths[$id]);
    }

    /**
     * The names of the directories from the root down to this one, itself
     * included; empty if the principal may not read it.
     *
     * @return list<string>
     */
    public function pathNames(string $id): array
    {
        return $this->paths[$id] ?? [];
    }

    /**
     * The readable directories with a directory on their path, themselves
     * included, whose name has a word starting with the query word, after
     * normalizing both (ADR 044). A phrase must start a word as a whole.
     *
     * @return list<string>
     */
    public function idsWhosePathMatches(string $word): array
    {
        $query = TextNormalizer::normalize($word);
        if ('' === $query) {
            return [];
        }
        $matches = [];
        foreach ($this->order as $id) {
            $parent = $this->parents[$id];
            if ((null !== $parent && isset($matches[$parent])) || str_contains(' '.$this->normalizedName($id), ' '.$query)) {
                $matches[$id] = true;
            }
        }

        return array_keys($matches);
    }

    /**
     * The readable directories a folder filter names (PRD 011): for a
     * single name every directory of that name, for a path such as
     * "Vorstand/Protokolle" every directory whose path ends with these
     * names. Names compare normalized, as a whole.
     *
     * @return list<string>
     */
    public function idsOfFolder(string $value): array
    {
        $names = array_values(array_filter(array_map(TextNormalizer::normalize(...), explode('/', $value)), static fn (string $name): bool => '' !== $name));
        if ([] === $names) {
            return [];
        }
        $last = $names[count($names) - 1];
        $found = [];
        foreach ($this->order as $id) {
            if ($this->normalizedName($id) !== $last) {
                continue;
            }
            $path = array_map(TextNormalizer::normalize(...), array_slice($this->paths[$id], -count($names)));
            if ($path === $names) {
                $found[] = $id;
            }
        }

        return $found;
    }

    /**
     * The readable directories among these and everything readable below
     * them, every parent before its children.
     *
     * @param list<string> $ids
     *
     * @return list<string>
     */
    public function idsBelow(array $ids): array
    {
        $below = array_fill_keys(array_filter($ids, $this->isReadable(...)), true);
        $result = [];
        foreach ($this->order as $id) {
            $parent = $this->parents[$id];
            if (isset($below[$id]) || (null !== $parent && isset($below[$parent]))) {
                $below[$id] = true;
                $result[] = $id;
            }
        }

        return $result;
    }

    private function normalizedName(string $id): string
    {
        $path = $this->paths[$id] ?? [];

        return $this->normalized[$id] ??= TextNormalizer::normalize($path[count($path) - 1] ?? '');
    }
}
