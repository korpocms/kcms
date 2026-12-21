<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * Where the active code release and the data directory of this
 * installation are, read from the paths file next to the front
 * controllers (ADR 019, ADR 025). The paths file holds no secrets.
 */
final readonly class InstallationPaths
{
    /**
     * The release ID of a checkout that is run directly, for example in
     * the Docker development environment. The updater never replaces a
     * development release.
     */
    public const string DEVELOPMENT_RELEASE = 'development';

    public function __construct(
        public string $codeDirectory,
        public string $dataDirectory,
        public string $releaseId,
    ) {
        foreach (['code' => $codeDirectory, 'data' => $dataDirectory] as $key => $directory) {
            if (!str_starts_with($directory, '/') || str_contains($directory, '/../') || str_ends_with($directory, '/..')) {
                throw new \InvalidArgumentException(sprintf('The %s directory must be an absolute path without "..": "%s".', $key, $directory));
            }
        }
        if (1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $releaseId)) {
            throw new \InvalidArgumentException(sprintf('Invalid release ID "%s".', $releaseId));
        }
    }

    /**
     * Reads the array the paths file returns.
     *
     * @throws \InvalidArgumentException if the array is not a valid paths file
     */
    public static function fromPathsFile(mixed $paths): self
    {
        if (!is_array($paths)) {
            throw new \InvalidArgumentException('The paths file must return an array.');
        }
        $value = static fn (string $key): string => is_string($paths[$key] ?? null) && '' !== $paths[$key]
            ? rtrim($paths[$key], '/')
            : throw new \InvalidArgumentException(sprintf('The paths file has no "%s" entry.', $key));

        return new self($value('code'), $value('data'), $value('release'));
    }

    public function isDevelopmentRelease(): bool
    {
        return self::DEVELOPMENT_RELEASE === $this->releaseId;
    }

    public function backendDirectory(): string
    {
        return $this->codeDirectory.'/backend';
    }

    public function configDirectory(): string
    {
        return $this->dataDirectory.'/config';
    }

    public function storageDirectory(): string
    {
        return $this->dataDirectory.'/storage';
    }

    public function cacheDirectory(): string
    {
        return $this->dataDirectory.'/cache';
    }

    public function tmpDirectory(): string
    {
        return $this->dataDirectory.'/tmp';
    }

    /**
     * The directory with the installed code packages (ADR 025): releases/
     * with one directory per core version and plugins/ with one per plugin
     * and version. It is kcms/, the parent of the data directory, except
     * in the development release, whose data directory lies in the
     * checkout; there it is packages/ in the data directory, so installed
     * plugins never mix with the plugin sources of the checkout.
     */
    public function packagesDirectory(): string
    {
        return $this->isDevelopmentRelease() ? $this->dataDirectory.'/packages' : dirname($this->dataDirectory);
    }
}
