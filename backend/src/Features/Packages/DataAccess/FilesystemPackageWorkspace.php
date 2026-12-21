<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Features\Packages\Domain\Model\PackageType;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Ports\PackageWorkspace;

/**
 * The files of updates: work directories in tmp/updates/<update id>/ of
 * the data directory, and the version directories of installed code in
 * releases/<version>/ and plugins/<id>/<version>/ of the packages
 * directory (ADR 017, ADR 025).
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
        'plugin' => ['backend', 'frontend', 'assets'],
    ];

    private const int MAX_ENTRIES = 50_000;

    private const int MAX_EXTRACTED_BYTES = 512 * 1024 * 1024;

    private const int MAX_MANIFEST_BYTES = 64 * 1024;

    /** Unix file type bits of the external attributes, and the type of a symbolic link. */
    private const int TYPE_MASK = 0o170000;

    private const int TYPE_LINK = 0o120000;

    public function __construct(private InstallationPaths $paths) {}

    public function workDirectory(string $updateId): string
    {
        $directory = $this->paths->tmpDirectory().'/updates/'.self::name($updateId);
        self::makeDirectory($directory);

        return $directory;
    }

    public function removeWorkDirectory(string $updateId): void
    {
        self::remove($this->paths->tmpDirectory().'/updates/'.self::name($updateId));
    }

    public function digest(string $file): array
    {
        $sha256 = hash_file('sha256', $file);
        $size = filesize($file);
        if (false === $sha256 || false === $size) {
            throw new UpdateRejected('The downloaded archive cannot be read.');
        }

        return [$sha256, $size];
    }

    public function extract(string $archive, string $directory, PackageType $type): void
    {
        $zip = new \ZipArchive();
        if (true !== $zip->open($archive, \ZipArchive::RDONLY | \ZipArchive::CHECKCONS)) {
            throw new UpdateRejected('The archive is not a valid ZIP file.');
        }

        try {
            self::remove($directory);
            self::makeDirectory($directory);
            $entries = $this->checkedEntries($zip, $type);
            foreach ($entries as $index => $name) {
                $target = $directory.'/'.$name;
                if (str_ends_with($name, '/')) {
                    self::makeDirectory($target);

                    continue;
                }
                self::makeDirectory(dirname($target));
                $source = $zip->getStream($name);
                $sink = @fopen($target, 'xb');
                if (false === $source || false === $sink) {
                    throw new UpdateRejected(sprintf('The archive entry %d cannot be extracted.', $index));
                }
                $copied = stream_copy_to_stream($source, $sink);
                fclose($source);
                fclose($sink);
                if (false === $copied) {
                    throw new UpdateRejected(sprintf('The archive entry %s cannot be extracted; the disk may be full.', $name));
                }
            }
        } finally {
            $zip->close();
        }
    }

    public function manifest(string $directory): array
    {
        $file = $directory.'/'.self::MANIFEST;
        $json = is_file($file) && filesize($file) <= self::MAX_MANIFEST_BYTES ? @file_get_contents($file) : false;
        if (false === $json) {
            throw new UpdateRejected('The package has no readable manifest at its root.');
        }

        try {
            $manifest = json_decode($json, true, 16, JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new UpdateRejected('The manifest is not valid JSON: '.$error->getMessage());
        }

        return is_array($manifest) ? $manifest : throw new UpdateRejected('The manifest must be a JSON object.');
    }

    public function compileErrors(string $directory): array
    {
        $useOpcache = self::opcacheEnabled();
        $errors = [];
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if (!$file instanceof \SplFileInfo || !$file->isFile() || 'php' !== $file->getExtension()) {
                continue;
            }
            $relative = substr($file->getPathname(), strlen($directory) + 1);

            try {
                if ($useOpcache) {
                    if (!@opcache_compile_file($file->getPathname())) {
                        $errors[] = $relative.': '.(error_get_last()['message'] ?? 'does not compile');
                    }
                } else {
                    token_get_all((string) file_get_contents($file->getPathname()), TOKEN_PARSE);
                }
            } catch (\ParseError $error) {
                $errors[] = sprintf('%s:%d: %s', $relative, $error->getLine(), $error->getMessage());
            }
        }

        return $errors;
    }

    public function placeRelease(string $stage, string $version, string $activeCodeDirectory): string
    {
        return $this->place($stage, $this->paths->packagesDirectory().'/releases/'.self::name($version), $activeCodeDirectory);
    }

    public function placePlugin(string $stage, string $pluginId, string $version, string $activeDirectory): string
    {
        return $this->place($stage, $this->paths->packagesDirectory().'/plugins/'.self::name($pluginId).'/'.self::name($version), $activeDirectory);
    }

    public function removeInstalled(string $directory): void
    {
        $packages = realpath($this->paths->packagesDirectory());
        $active = $this->paths->codeDirectory;
        $real = realpath($directory);
        if (false === $real || false === $packages || !str_starts_with($real, $packages.'/') || $real === realpath($active)) {
            return;
        }
        self::remove($real);
    }

    /**
     * @return array<int, string> the checked entry names by index
     *
     * @throws UpdateRejected
     */
    private function checkedEntries(\ZipArchive $zip, PackageType $type): array
    {
        if ($zip->numFiles > self::MAX_ENTRIES) {
            throw new UpdateRejected(sprintf('The archive has more than %d entries.', self::MAX_ENTRIES));
        }
        $roleDirectories = self::ROLE_DIRECTORIES[$type->value];
        $entries = [];
        $total = 0;
        $hasManifest = false;
        for ($index = 0; $index < $zip->numFiles; ++$index) {
            $stat = $zip->statIndex($index);
            if (false === $stat) {
                throw new UpdateRejected(sprintf('The archive entry %d cannot be read.', $index));
            }
            $name = $stat['name'];
            if (!self::isSafeName($name)) {
                throw new UpdateRejected(sprintf('The archive entry %d has an unsafe path.', $index));
            }
            $system = 0;
            $attributes = 0;
            if ($zip->getExternalAttributesIndex($index, $system, $attributes) && \ZipArchive::OPSYS_UNIX === $system && is_int($attributes) && self::TYPE_LINK === (($attributes >> 16) & self::TYPE_MASK)) {
                throw new UpdateRejected(sprintf('The archive entry %s is a symbolic link.', $name));
            }
            $root = explode('/', $name)[0];
            if (self::MANIFEST === $name) {
                $hasManifest = true;
            } elseif (!in_array($root, $roleDirectories, true) || $root === $name) {
                throw new UpdateRejected(sprintf('The archive entry %s is outside the role directories %s.', $name, implode(', ', $roleDirectories)));
            }
            $total += $stat['size'];
            if ($total > self::MAX_EXTRACTED_BYTES) {
                throw new UpdateRejected(sprintf('The archive extracts to more than %d bytes.', self::MAX_EXTRACTED_BYTES));
            }
            $entries[$index] = $name;
        }
        if (!$hasManifest) {
            throw new UpdateRejected('The archive has no '.self::MANIFEST.' at its root; packages have no top-level folder.');
        }

        return $entries;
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

    /**
     * @throws UpdateRejected
     */
    private function place(string $stage, string $target, string $active): string
    {
        if (realpath($target) === realpath($active) && false !== realpath($active)) {
            throw new UpdateRejected('The version to install is the active one.');
        }
        self::remove($target);
        self::makeDirectory(dirname($target));
        if (!@rename($stage, $target)) {
            throw new UpdateRejected(sprintf('Cannot move the staged package to %s.', $target));
        }

        return $target;
    }

    private static function opcacheEnabled(): bool
    {
        if (!function_exists('opcache_compile_file') || !function_exists('opcache_get_status')) {
            return false;
        }
        $status = @opcache_get_status(false);

        return is_array($status) && true === ($status['opcache_enabled'] ?? false);
    }

    private static function name(string $name): string
    {
        if (1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $name)) {
            throw new \InvalidArgumentException(sprintf('Invalid directory name "%s".', $name));
        }

        return $name;
    }

    private static function makeDirectory(string $directory): void
    {
        if (!is_dir($directory) && !@mkdir($directory, 0o770, true) && !is_dir($directory)) {
            throw new UpdateRejected(sprintf('Cannot create the directory %s.', $directory));
        }
    }

    private static function remove(string $path): void
    {
        if (is_link($path) || is_file($path)) {
            @unlink($path);

            return;
        }
        if (!is_dir($path)) {
            return;
        }
        $entries = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator($path, \FilesystemIterator::SKIP_DOTS),
            \RecursiveIteratorIterator::CHILD_FIRST,
        );
        foreach ($entries as $entry) {
            if ($entry instanceof \SplFileInfo) {
                $entry->isDir() && !$entry->isLink() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
            }
        }
        @rmdir($path);
    }
}
