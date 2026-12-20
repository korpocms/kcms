<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

use Kcms\Tools\Architecture\AllowList\AllowList;
use Kcms\Tools\Architecture\AllowList\ResolvedUnit;
use Kcms\Tools\Architecture\AllowList\UnitResolver;

/**
 * The source tree the architecture rules check, such as backend/src or
 * the fixture tree, with the units of the PHP graph (ADR 026) that its
 * files belong to. Files outside the tree, such as tests and tools, are
 * not checked.
 */
final readonly class SourceTree
{
    private string $root;
    private UnitResolver $units;

    public function __construct(string $sourceRoot, string $allowListPath)
    {
        $this->root = rtrim(realpath($sourceRoot) ?: $sourceRoot, '/').'/';
        $this->units = UnitResolver::forGraph(AllowList::fromFile($allowListPath)->graph('php'));
    }

    public function contains(string $file): bool
    {
        return str_starts_with($file, $this->root);
    }

    /**
     * The unit a file belongs to, or null for files outside the tree or
     * outside every unit.
     */
    public function unitOf(string $file): ?ResolvedUnit
    {
        if (!$this->contains($file)) {
            return null;
        }

        return $this->units->resolve(substr($file, strlen($this->root)));
    }
}
