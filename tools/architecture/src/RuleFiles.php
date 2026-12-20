<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture;

/**
 * The rule files below a rules directory, found on disk, so a new rule
 * cannot be forgotten. Each file must declare one class named like the
 * file, in the namespace that mirrors its directory.
 */
final class RuleFiles
{
    private function __construct() {}

    /**
     * Loads every PHP file below the directory.
     *
     * @return array<string, array{string, bool}> by file path relative to the directory: the class
     *                                            the file must declare, and whether it does
     */
    public static function load(string $directory, string $namespace): array
    {
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        $classes = [];
        foreach ($files as $file) {
            if (!$file instanceof \SplFileInfo || !$file->isFile() || 'php' !== $file->getExtension()) {
                continue;
            }
            $relativePath = str_replace('\\', '/', substr($file->getPathname(), strlen($directory) + 1));
            $class = rtrim($namespace, '\\').'\\'.str_replace('/', '\\', substr($relativePath, 0, -4));

            // Not through the autoloader: it includes a file again for
            // every lookup of a class the file does not declare.
            require_once $file->getPathname();
            $classes[$relativePath] = [$class, class_exists($class, false)];
        }
        ksort($classes);

        return $classes;
    }

    /**
     * Creates the rule without calling its constructor. The matrix ID and
     * the message describe the rule itself, not its configuration, so
     * they never need constructor arguments.
     *
     * @param class-string<ArchitectureRule> $class
     */
    public static function instantiate(string $class): ArchitectureRule
    {
        return new \ReflectionClass($class)->newInstanceWithoutConstructor();
    }
}
