<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;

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
    public function workDirectory(string $updateId): string;

    public function removeWorkDirectory(string $updateId): void;

    /**
     * The SHA-256 digest and size of a file.
     *
     * @return array{string, int}
     */
    public function digest(string $file): array;

    /**
     * Extracts a package archive into an empty directory. Absolute paths,
     * ".." segments, symbolic links, and files outside the role
     * directories of the type are rejected (ADR 014).
     *
     * @throws UpdateRejected
     */
    public function extract(string $archive, string $directory, PackageType $type): void;

    /**
     * The decoded manifest kcms-package.json of an extracted package.
     *
     * @return array<mixed>
     *
     * @throws UpdateRejected
     */
    public function manifest(string $directory): array;

    /**
     * Compiles every PHP file of the directory without running it.
     *
     * @return list<string> the errors, empty if every file compiles
     */
    public function compileErrors(string $directory): array;

    /**
     * Moves the staged core release to its version directory and returns
     * it. A leftover of an earlier attempt is replaced; the active release
     * never is.
     *
     * @throws UpdateRejected
     */
    public function placeRelease(string $stage, string $version, string $activeCodeDirectory): string;

    /**
     * Moves the staged plugin to its version directory and returns it.
     *
     * @throws UpdateRejected
     */
    public function placePlugin(string $stage, string $pluginId, string $version, string $activeDirectory): string;

    /**
     * Removes a directory of installed code below the packages directory;
     * any other path is left alone.
     */
    public function removeInstalled(string $directory): void;
}
