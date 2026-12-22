<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\PackageType;

/**
 * The files of an update: its work directory in tmp/ of the data
 * directory, and the versioned directories of installed code (ADR 017,
 * ADR 025).
 */
interface PackageWorkspace
{
    /**
     * The work directory of the update, created if needed.
     */
    #[\NoDiscard]
    public function workDirectory(string $updateId): string|WorkDirectoryFailure;

    /**
     * Removes the work directory of the update. Null on success.
     */
    #[\NoDiscard]
    public function removeWorkDirectory(string $updateId): ?RemoveWorkDirectoryFailure;

    /**
     * The SHA-256 digest and size of a file.
     *
     * @return array{string, int}|DigestFailure
     */
    #[\NoDiscard]
    public function digest(string $file): array|DigestFailure;

    /**
     * Extracts a package archive into an empty directory. Absolute paths,
     * ".." segments, symbolic links, and files outside the role
     * directories of the type are rejected (ADR 014). Null on success.
     */
    #[\NoDiscard]
    public function extract(string $archive, string $directory, PackageType $type): ?ExtractPackageFailure;

    /**
     * The decoded manifest kcms-package.json of an extracted package.
     *
     * @return array<mixed>|ReadManifestFailure
     */
    #[\NoDiscard]
    public function manifest(string $directory): array|ReadManifestFailure;

    /**
     * Parses every PHP file of the directory for syntax errors without
     * running or declaring it.
     *
     * @return CompileErrorsFailure|list<string> the errors, empty if every file compiles
     */
    #[\NoDiscard]
    public function compileErrors(string $directory): array|CompileErrorsFailure;

    /**
     * Moves the staged core release to its version directory and returns
     * it. A leftover of an earlier attempt is replaced; the active release
     * never is.
     */
    #[\NoDiscard]
    public function placeRelease(string $stage, string $version, string $activeCodeDirectory): PlaceReleaseFailure|string;

    /**
     * Removes a directory of installed code below the packages directory;
     * any other path is left alone. Null on success.
     */
    #[\NoDiscard]
    public function removeInstalled(string $directory): ?RemoveInstalledFailure;
}
