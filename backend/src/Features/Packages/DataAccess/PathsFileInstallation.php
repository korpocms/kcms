<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;

/**
 * Switches the installation through files (ADR 017, ADR 019): the pause
 * file in tmp/, the paths file next to the front controllers, and the web
 * root.
 *
 * A release switch first copies the release's public/ into the web root:
 * files with content-hashed names first, then the files with fixed names
 * (front controllers, .htaccess, app/index.html), each written under a
 * temporary name and renamed over the old one. The paths file is renamed
 * last. Files the old release had and the new one lacks stay until a
 * later cleanup. OPcache forgets every replaced PHP file at once, so no
 * request keeps running a cached old paths file.
 */
final readonly class PathsFileInstallation implements ActiveInstallation
{
    public const string PATHS_FILE = 'kcms-paths';

    /** The seconds clients wait before they retry during the pause. */
    private const int RETRY_AFTER_SECONDS = 5;

    public function __construct(
        private InstallationConfiguration $configuration,
        private string $documentRoot,
    ) {}

    public function pause(?string $verifying = null): void
    {
        $this->configuration->writeUpdatePause(self::RETRY_AFTER_SECONDS, $verifying);
    }

    public function unpause(): void
    {
        $this->configuration->removeUpdatePause();
    }

    public function isDevelopmentRelease(): bool
    {
        return $this->configuration->paths->isDevelopmentRelease();
    }

    public function activeRelease(): array
    {
        return [$this->configuration->paths->codeDirectory, $this->configuration->paths->releaseId];
    }

    public function switchRelease(string $codeDirectory, string $releaseId): void
    {
        if ($this->isDevelopmentRelease()) {
            throw new UpdateRejected('The development release is never replaced by an update.');
        }

        try {
            $paths = new InstallationPaths($codeDirectory, $this->configuration->paths->dataDirectory, $releaseId);
        } catch (\InvalidArgumentException $invalid) {
            throw new UpdateRejected($invalid->getMessage(), 0, $invalid);
        }
        if (!is_dir($codeDirectory.'/backend') || !is_dir($codeDirectory.'/public')) {
            throw new UpdateRejected(sprintf('%s is not a release directory.', $codeDirectory));
        }

        $files = self::files($codeDirectory.'/public', ['kcms-paths.php', 'kcms']);
        usort($files, static fn (string $a, string $b): int => self::hasFixedName($a) <=> self::hasFixedName($b) ?: strcmp($a, $b));
        foreach ($files as $file) {
            self::copy($codeDirectory.'/public/'.$file, $this->documentRoot.'/'.$file);
        }

        new ConfigurationStore($this->documentRoot)->write(self::PATHS_FILE, [
            'code' => $paths->codeDirectory,
            'data' => $paths->dataDirectory,
            'release' => $paths->releaseId,
        ]);
        self::forgetCompiled($this->documentRoot.'/'.self::PATHS_FILE.'.php');
    }

    public function publishPluginFiles(string $pluginDirectory, string $pluginId, string $version): void
    {
        $target = $this->pluginFilesDirectory($pluginId, $version);
        foreach (['frontend' => '', 'assets' => '/assets'] as $roleDirectory => $subdirectory) {
            if (!is_dir($pluginDirectory.'/'.$roleDirectory)) {
                continue;
            }
            foreach (self::files($pluginDirectory.'/'.$roleDirectory) as $file) {
                self::copy($pluginDirectory.'/'.$roleDirectory.'/'.$file, $target.$subdirectory.'/'.$file);
            }
        }
    }

    public function removePluginFiles(string $pluginId, string $version): void
    {
        $directory = $this->pluginFilesDirectory($pluginId, $version);
        if (!is_dir($directory)) {
            return;
        }
        $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
        foreach ($entries as $entry) {
            if ($entry instanceof \SplFileInfo) {
                $entry->isDir() && !$entry->isLink() ? @rmdir($entry->getPathname()) : @unlink($entry->getPathname());
            }
        }
        @rmdir($directory);
    }

    private function pluginFilesDirectory(string $pluginId, string $version): string
    {
        foreach ([$pluginId, $version] as $name) {
            if (1 !== preg_match('/^[A-Za-z0-9][A-Za-z0-9.+_-]*$/', $name)) {
                throw new \InvalidArgumentException(sprintf('Invalid directory name "%s".', $name));
            }
        }

        return $this->documentRoot.'/app/plugins/'.$pluginId.'/'.$version;
    }

    /**
     * Files with fixed names are replaced last: requests may load them at
     * any time, and they reference the hashed files.
     */
    private static function hasFixedName(string $file): bool
    {
        return str_ends_with($file, '.php') || '.htaccess' === basename($file) || 'app/index.html' === $file;
    }

    /**
     * The files below the directory, relative to it.
     *
     * @param list<string> $skip top-level names to leave out
     *
     * @return list<string>
     */
    private static function files(string $directory, array $skip = []): array
    {
        $files = [];
        $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($directory, \FilesystemIterator::SKIP_DOTS));
        foreach ($entries as $entry) {
            if (!$entry instanceof \SplFileInfo || !$entry->isFile() || $entry->isLink()) {
                continue;
            }
            $relative = substr($entry->getPathname(), strlen($directory) + 1);
            if (!in_array(explode('/', $relative)[0], $skip, true)) {
                $files[] = $relative;
            }
        }

        return $files;
    }

    /**
     * Copies a file under a temporary name and renames it over the target,
     * unless the target has the same content already.
     *
     * @throws UpdateRejected
     */
    private static function copy(string $source, string $target): void
    {
        if (is_file($target) && hash_file('sha256', $target) === hash_file('sha256', $source)) {
            return;
        }
        $directory = dirname($target);
        if (!is_dir($directory) && !@mkdir($directory, 0o775, true) && !is_dir($directory)) {
            throw new UpdateRejected(sprintf('Cannot create the directory %s.', $directory));
        }
        $temporary = sprintf('%s/.%s.%s.tmp', $directory, basename($target), bin2hex(random_bytes(6)));
        if (!@copy($source, $temporary) || !@rename($temporary, $target)) {
            @unlink($temporary);

            throw new UpdateRejected(sprintf('Cannot replace %s; the disk may be full.', $target));
        }
        if (str_ends_with($target, '.php')) {
            self::forgetCompiled($target);
        }
    }

    private static function forgetCompiled(string $file): void
    {
        if (function_exists('opcache_invalidate')) {
            @opcache_invalidate($file, true);
        }
    }
}
