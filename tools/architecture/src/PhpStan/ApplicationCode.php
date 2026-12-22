<?php

declare(strict_types=1);

namespace Kcms\Tools\Architecture\PhpStan;

/**
 * The application code that the rules of ADR 037 check: backend/src,
 * backend/bin, backend/bootstrap.php, backend/migrations, and public, or
 * the fixture tree. Tests and tools are no application code; they may
 * throw and catch freely.
 */
final readonly class ApplicationCode
{
    /**
     * @var list<string> files, and directories ending in "/"
     */
    private array $paths;

    /**
     * @param list<string> $paths files and directories
     */
    public function __construct(array $paths)
    {
        $this->paths = array_map(
            static function (string $path): string {
                $real = realpath($path) ?: $path;

                return is_dir($real) ? rtrim($real, '/').'/' : $real;
            },
            $paths,
        );
    }

    public function contains(string $file): bool
    {
        foreach ($this->paths as $path) {
            if ($file === $path || (str_ends_with($path, '/') && str_starts_with($file, $path))) {
                return true;
            }
        }

        return false;
    }
}
