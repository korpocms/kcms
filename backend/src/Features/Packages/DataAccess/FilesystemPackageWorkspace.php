<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryDefect;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryOutsideRoleDirectories;
use Kcms\Features\Packages\Domain\Ports\ArchiveEntryRejected;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimit;
use Kcms\Features\Packages\Domain\Ports\ArchiveLimitExceeded;
use Kcms\Features\Packages\Domain\Ports\CompileErrorsFailure;
use Kcms\Features\Packages\Domain\Ports\DigestFailure;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryFailed;
use Kcms\Features\Packages\Domain\Ports\ExtractDirectoryProblem;
use Kcms\Features\Packages\Domain\Ports\ExtractPackageError;
use Kcms\Features\Packages\Domain\Ports\ExtractPackageFailure;
use Kcms\Features\Packages\Domain\Ports\PackageWorkspace;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\PlaceReleaseProblem;
use Kcms\Features\Packages\Domain\Ports\ReadManifestFailure;
use Kcms\Features\Packages\Domain\Ports\RemoveInstalledFailure;
use Kcms\Features\Packages\Domain\Ports\RemoveWorkDirectoryFailure;
use Kcms\Features\Packages\Domain\Ports\WorkDirectoryFailure;

/**
 * The files of updates: work directories in tmp/updates/<update id>/ of
 * the data directory, and the version directories of installed code in
 * releases/<version>/ of the packages directory (ADR 017, ADR 025).
 *
 * Archives are extracted entry by entry, never with ZipArchive::extractTo,
 * after every entry was checked: no absolute paths, backslashes, "." or
 * ".." segments, symbolic links, or files outside the role directories of
 * the package type (ADR 014). Sizes are limited, so an archive cannot fill
 * the disk with a few kilobytes.
 *
 * The compile check uses opcache_compile_file() where OPcache is enabled,
 * which also finds compile errors beyond syntax (ADR 017). Elsewhere, such
 * as on the command line, it parses each file with token_get_all() and
 * TOKEN_PARSE, which finds syntax errors only. php -l is not used: shared
 * hosting often forbids starting processes. (proposed overnight, pending
 * review)
 */
final readonly class FilesystemPackageWorkspace implements PackageWorkspace
{
    public const string MANIFEST = 'kcms-package.json';

    private const array ROLE_DIRECTORIES = [
        'core' => ['backend', 'public'],
    ];

    private const int MAX_ENTRIES = 50_000;

    private const int MAX_EXTRACTED_BYTES = 512 * 1024 * 1024;

    private const int MAX_MANIFEST_BYTES = 64 * 1024;

    /** Unix file type bits of the external attributes, and the type of a symbolic link. */
    private const int TYPE_MASK = 0o170000;

    private const int TYPE_LINK = 0o120000;

    public function __construct(private InstallationPaths $paths) {}

    #[\NoDiscard]
    public function workDirectory(string $updateId): string|WorkDirectoryFailure
    {
        $directory = $this->paths->tmpDirectory().'/updates/'.self::name($updateId);

        return self::makeDirectory($directory) ? $directory : new WorkDirectoryFailure($directory);
    }

    #[\NoDiscard]
    public function removeWorkDirectory(string $updateId): ?RemoveWorkDirectoryFailure
    {
        return self::remove($this->paths->tmpDirectory().'/updates/'.self::name($updateId)) ? null : RemoveWorkDirectoryFailure::NotRemoved;
    }

    #[\NoDiscard]
    public function digest(string $file): array|DigestFailure
    {
        $sha256 = @hash_file('sha256', $file);
        $size = @filesize($file);
        if (false === $sha256 || false === $size) {
            return DigestFailure::FileUnreadable;
        }

        return [$sha256, $size];
    }

    #[\NoDiscard]
    public function extract(string $archive, string $directory, PackageType $type): ?ExtractPackageFailure
    {
        $zip = new \ZipArchive();
        if (true !== @$zip->open($archive, \ZipArchive::RDONLY | \ZipArchive::CHECKCONS)) {
            return ExtractPackageError::NotZip;
        }

        try {
            return $this->extractEntries($zip, $directory, $type);
        } finally {
            $zip->close();
        }
    }

    #[\NoDiscard]
    public function manifest(string $directory): array|ReadManifestFailure
    {
        $file = $directory.'/'.self::MANIFEST;
        $json = is_file($file) && filesize($file) <= self::MAX_MANIFEST_BYTES ? @file_get_contents($file) : false;
        if (false === $json) {
            return ReadManifestFailure::Unreadable;
        }

        $manifest = json_decode($json, true, 16);
        if (null === $manifest && JSON_ERROR_NONE !== json_last_error()) {
            return ReadManifestFailure::NotJson;
        }

        return is_array($manifest) ? $manifest : ReadManifestFailure::NotObject;
    }

    #[\NoDiscard]
    public function compileErrors(string $directory): array|CompileErrorsFailure
    {
        $useOpcache = self::opcacheEnabled();
        $errors = [];

        try {
            $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
            foreach ($files as $file) {
                if (!$file instanceof \SplFileInfo || !$file->isFile() || 'php' !== $file->getExtension()) {
                    continue;
                }
                $relative = substr($file->getPathname(), strlen($directory) + 1);
                $error = self::compileError($file->getPathname(), $useOpcache);
                if (null !== $error) {
                    $errors[] = $relative.$error;
                }
            }
        } catch (\UnexpectedValueException) {
            return CompileErrorsFailure::FilesUnreadable;
        }

        return $errors;
    }

    #[\NoDiscard]
    public function placeRelease(string $stage, string $version, string $activeCodeDirectory): PlaceReleaseFailure|string
    {
        $target = $this->paths->packagesDirectory().'/releases/'.self::name($version);
        if (realpath($target) === realpath($activeCodeDirectory) && false !== realpath($activeCodeDirectory)) {
            return new PlaceReleaseFailure(PlaceReleaseProblem::ActiveVersion, $target);
        }
        if (!self::remove($target)) {
            return new PlaceReleaseFailure(PlaceReleaseProblem::NotCleared, $target);
        }
        if (!self::makeDirectory(dirname($target))) {
            return new PlaceReleaseFailure(PlaceReleaseProblem::DirectoryNotCreated, dirname($target));
        }
        if (!@rename($stage, $target)) {
            return new PlaceReleaseFailure(PlaceReleaseProblem::NotMoved, $target);
        }

        return $target;
    }

    #[\NoDiscard]
    public function removeInstalled(string $directory): ?RemoveInstalledFailure
    {
        $packages = realpath($this->paths->packagesDirectory());
        $active = $this->paths->codeDirectory;
        $real = realpath($directory);
        if (false === $real || false === $packages || !str_starts_with($real, $packages.'/') || $real === realpath($active)) {
            return null;
        }

        return self::remove($real) ? null : RemoveInstalledFailure::NotRemoved;
    }

    /**
     * Extracts the checked entries into the emptied directory.
     */
    #[\NoDiscard]
    private function extractEntries(\ZipArchive $zip, string $directory, PackageType $type): ?ExtractPackageFailure
    {
        if (!self::remove($directory)) {
            return new ExtractDirectoryFailed(ExtractDirectoryProblem::NotCleared, $directory);
        }
        if (!self::makeDirectory($directory)) {
            return new ExtractDirectoryFailed(ExtractDirectoryProblem::NotCreated, $directory);
        }
        $entries = $this->checkedEntries($zip, $type);
        if (!is_array($entries)) {
            return $entries;
        }
        foreach ($entries as $index => $name) {
            $target = $directory.'/'.$name;
            if (str_ends_with($name, '/')) {
                if (!self::makeDirectory($target)) {
                    return new ExtractDirectoryFailed(ExtractDirectoryProblem::NotCreated, $target);
                }

                continue;
            }
            if (!self::makeDirectory(dirname($target))) {
                return new ExtractDirectoryFailed(ExtractDirectoryProblem::NotCreated, dirname($target));
            }
            $source = $zip->getStream($name);
            $sink = @fopen($target, 'xb');
            if (false === $source || false === $sink) {
                return new ArchiveEntryRejected(ArchiveEntryDefect::NotExtracted, $index, $name);
            }
            $copied = stream_copy_to_stream($source, $sink);
            fclose($source);
            fclose($sink);
            if (false === $copied) {
                return new ArchiveEntryRejected(ArchiveEntryDefect::NotWritten, $index, $name);
            }
        }

        return null;
    }

    /**
     * @return array<int, string>|ExtractPackageFailure the checked entry names by index
     */
    #[\NoDiscard]
    private function checkedEntries(\ZipArchive $zip, PackageType $type): array|ExtractPackageFailure
    {
        if ($zip->numFiles > self::MAX_ENTRIES) {
            return new ArchiveLimitExceeded(ArchiveLimit::Entries, self::MAX_ENTRIES);
        }
        $roleDirectories = self::ROLE_DIRECTORIES[$type->value];
        $entries = [];
        $total = 0;
        $hasManifest = false;
        for ($index = 0; $index < $zip->numFiles; ++$index) {
            $stat = $zip->statIndex($index);
            if (false === $stat) {
                return new ArchiveEntryRejected(ArchiveEntryDefect::Unreadable, $index, '');
            }
            $name = $stat['name'];
            if (!self::isSafeName($name)) {
                return new ArchiveEntryRejected(ArchiveEntryDefect::UnsafePath, $index, $name);
            }
            $system = 0;
            $attributes = 0;
            if ($zip->getExternalAttributesIndex($index, $system, $attributes) && \ZipArchive::OPSYS_UNIX === $system && is_int($attributes) && self::TYPE_LINK === (($attributes >> 16) & self::TYPE_MASK)) {
                return new ArchiveEntryRejected(ArchiveEntryDefect::SymbolicLink, $index, $name);
            }
            $root = explode('/', $name)[0];
            if (self::MANIFEST === $name) {
                $hasManifest = true;
            } elseif (!in_array($root, $roleDirectories, true) || $root === $name) {
                return new ArchiveEntryOutsideRoleDirectories($name, $roleDirectories);
            }
            $total += $stat['size'];
            if ($total > self::MAX_EXTRACTED_BYTES) {
                return new ArchiveLimitExceeded(ArchiveLimit::ExtractedBytes, self::MAX_EXTRACTED_BYTES);
            }
            $entries[$index] = $name;
        }
        if (!$hasManifest) {
            return ExtractPackageError::ManifestMissing;
        }

        return $entries;
    }

    /**
     * The compile error of one file, as the text after its relative path,
     * or null if it compiles.
     */
    private static function compileError(string $file, bool $useOpcache): ?string
    {
        try {
            if ($useOpcache) {
                return @opcache_compile_file($file) ? null : ': '.(error_get_last()['message'] ?? 'does not compile');
            }
            token_get_all((string) @file_get_contents($file), TOKEN_PARSE);
        } catch (\ParseError $error) {
            return sprintf(':%d: %s', $error->getLine(), $error->getMessage());
        }

        return null;
    }

    private static function isSafeName(string $name): bool
    {
        if ('' === $name || str_starts_with($name, '/') || str_contains($name, '\\') || 1 === preg_match('/[\x00-\x1F\x7F]|^[A-Za-z]:/', $name)) {
            return false;
        }
        $segments = explode('/', str_ends_with($name, '/') ? substr($name, 0, -1) : $name);
        foreach ($segments as $segment) {
            if ('' === $segment || '.' === $segment || '..' === $segment) {
                return false;
            }
        }

        return true;
    }

    private static function opcacheEnabled(): bool
    {
        if (!function_exists('opcache_compile_file') || !function_exists('opcache_get_status')) {
            return false;
        }
        $status = @opcache_get_status(false);

        return is_array($status) && true === ($status['opcache_enabled'] ?? false);
    }

    /**
     * The name as a directory name. Callers pass update IDs and checked
     * SemVer versions only.
     */
    private static function name(string $name): string
    {
        if (1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $name)) {
            throw new Unrecoverable(sprintf('the directory name "%s" is an update ID or a checked version', $name));
        }

        return $name;
    }

    /**
     * @return bool whether the directory exists afterwards
     */
    private static function makeDirectory(string $directory): bool
    {
        return is_dir($directory) || @mkdir($directory, 0o770, true) || is_dir($directory);
    }

    /**
     * Removes a file or a directory tree.
     *
     * @return bool whether nothing is left at the path
     */
    private static function remove(string $path): bool
    {
        if (is_link($path) || is_file($path)) {
            @unlink($path);

            return !file_exists($path) && !is_link($path);
        }
        if (!is_dir($path)) {
            return true;
        }

        try {
            $entries = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($path, \FilesystemIterator::SKIP_DOTS),
                \RecursiveIteratorIterator::CHILD_FIRST,
            );
            foreach ($entries as $entry) {
                if ($entry instanceof \SplFileInfo) {
                    $entry->isDir() && !$entry->isLink() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
                }
            }
        } catch (\UnexpectedValueException) {
            // A directory that cannot be opened stays; the check below reports it.
        }
        @rmdir($path);

        return !file_exists($path);
    }
}
