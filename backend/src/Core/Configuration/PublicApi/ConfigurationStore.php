<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

use Kcms\Core\Configuration\Internal\AtomicFile;
use Kcms\Core\Configuration\Internal\PhpArrayCodec;

/**
 * Reads and writes the configuration files of one directory. Each file
 * is a PHP file named <name>.php that returns an array written with
 * var_export (ADR 019). Writes replace the file atomically.
 */
final readonly class ConfigurationStore
{
    public function __construct(private string $directory) {}

    /**
     * The values of the file, or null if it does not exist.
     *
     * @return null|array<mixed>
     *
     * @throws \UnexpectedValueException if the file is not a configuration file
     */
    public function read(string $name): ?array
    {
        $path = $this->path($name);
        if (!is_file($path)) {
            return null;
        }
        $source = @file_get_contents($path);
        if (false === $source) {
            throw new \RuntimeException(sprintf('Cannot read the configuration file %s.', $path));
        }

        try {
            return PhpArrayCodec::decode($source);
        } catch (\UnexpectedValueException $error) {
            throw new \UnexpectedValueException(sprintf('Invalid configuration file %s: %s', $path, $error->getMessage()), 0, $error);
        }
    }

    /**
     * @param array<mixed> $values scalars, null, and arrays of them
     */
    public function write(string $name, array $values): void
    {
        AtomicFile::write($this->path($name), PhpArrayCodec::encode($values));
    }

    public function delete(string $name): void
    {
        $path = $this->path($name);
        if (is_file($path) && !@unlink($path)) {
            throw new \RuntimeException(sprintf('Cannot delete the configuration file %s.', $path));
        }
    }

    private function path(string $name): string
    {
        if (1 !== preg_match('/^[a-z][a-z0-9-]*$/', $name)) {
            throw new \InvalidArgumentException(sprintf('Invalid configuration name "%s".', $name));
        }

        return $this->directory.'/'.$name.'.php';
    }
}
