<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\Internal;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A template file inside a template root (ADR 028). The path is
 * normalised without touching the file system, so "." and ".." segments
 * cannot lead out of the root. Absolute paths must lie inside the root;
 * relative paths are relative to it. Template paths are fixed by the
 * code that renders them, so a path outside the root is a bug.
 */
final readonly class TemplatePath
{
    private function __construct(
        /** The path relative to the root, without leading slash. */
        public string $name,
    ) {}

    public static function inside(string $root, string $path): self
    {
        if ('' === $path || str_contains($path, "\0")) {
            throw new Unrecoverable('A template path is never empty and never contains NUL bytes.');
        }
        $normalisedRoot = self::normalise($root);
        $normalisedPath = self::normalise(str_starts_with($path, '/') ? $path : $root.'/'.$path);
        if (!str_starts_with($normalisedPath, $normalisedRoot.'/')) {
            throw new Unrecoverable(sprintf('Templates lie inside the template root "%s", but "%s" does not.', $root, $path));
        }

        return new self(substr($normalisedPath, strlen($normalisedRoot) + 1));
    }

    /**
     * Resolves "." and ".." segments and duplicate slashes. A ".." above
     * the file system root is kept as "..", so it never matches a root.
     */
    private static function normalise(string $path): string
    {
        $segments = [];
        foreach (explode('/', $path) as $segment) {
            if ('' === $segment || '.' === $segment) {
                continue;
            }
            if ('..' === $segment && [] !== $segments && '..' !== end($segments)) {
                array_pop($segments);

                continue;
            }
            $segments[] = $segment;
        }

        return (str_starts_with($path, '/') ? '/' : '').implode('/', $segments);
    }
}
