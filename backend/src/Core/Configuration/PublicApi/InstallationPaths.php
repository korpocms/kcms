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

    private function __construct(
        public string $codeDirectory,
        public string $dataDirectory,
        public string $releaseId,
    ) {}

    /**
     * Checks the directories and the release ID: from the paths file, or
     * of a release that an update switches to.
     */
    #[\NoDiscard]
    public static function parse(string $codeDirectory, string $dataDirectory, string $releaseId): ParseInstallationPathsFailure|self
    {
        return match (true) {
            !self::isAbsoluteDirectory($codeDirectory) => ParseInstallationPathsFailure::InvalidCodeDirectory,
            !self::isAbsoluteDirectory($dataDirectory) => ParseInstallationPathsFailure::InvalidDataDirectory,
            1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $releaseId) => ParseInstallationPathsFailure::InvalidReleaseId,
            default => new self($codeDirectory, $dataDirectory, $releaseId),
        };
    }

    /**
     * Reads the array the paths file returns.
     */
    #[\NoDiscard]
    public static function parsePathsFile(mixed $paths): ParsePathsFileFailure|self
    {
        if (!is_array($paths)) {
            return ParsePathsFileFailure::NotAnArray;
        }
        $entry = static fn (string $key): ?string => is_string($paths[$key] ?? null) && '' !== $paths[$key] ? rtrim($paths[$key], '/') : null;
        $code = $entry('code');
        $data = $entry('data');
        $release = $entry('release');
        if (null === $code) {
            return ParsePathsFileFailure::MissingCodeEntry;
        }
        if (null === $data) {
            return ParsePathsFileFailure::MissingDataEntry;
        }
        if (null === $release) {
            return ParsePathsFileFailure::MissingReleaseEntry;
        }
        $parsed = self::parse($code, $data, $release);
        if (!$parsed instanceof ParseInstallationPathsFailure) {
            return $parsed;
        }

        return match ($parsed) {
            ParseInstallationPathsFailure::InvalidCodeDirectory => ParsePathsFileFailure::InvalidCodeDirectory,
            ParseInstallationPathsFailure::InvalidDataDirectory => ParsePathsFileFailure::InvalidDataDirectory,
            ParseInstallationPathsFailure::InvalidReleaseId => ParsePathsFileFailure::InvalidReleaseId,
        };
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
     * with one directory per core version. It is kcms/, the parent of the
     * data directory, except in the development release, whose data
     * directory lies in the checkout; there it is packages/ in the data
     * directory, so installed code never mixes with the checkout.
     */
    public function packagesDirectory(): string
    {
        return $this->isDevelopmentRelease() ? $this->dataDirectory.'/packages' : dirname($this->dataDirectory);
    }

    private static function isAbsoluteDirectory(string $directory): bool
    {
        return str_starts_with($directory, '/') && !str_contains($directory, '/../') && !str_ends_with($directory, '/..');
    }
}
