<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\DataAccess;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstallationPaths;
use Kcms\Core\Configuration\PublicApi\ParseInstallationPathsFailure;
use Kcms\Core\Configuration\PublicApi\WriteConfigurationFailure;
use Kcms\Core\Configuration\PublicApi\WriteUpdatePauseFailure;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\PauseFailure;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileFailed;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileProblem;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseError;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\UnpauseFailure;
use Random\RandomException;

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

    #[\NoDiscard]
    public function pause(?string $verifying = null): ?PauseFailure
    {
        $failure = $this->configuration->writeUpdatePause(self::RETRY_AFTER_SECONDS, $verifying);

        return match ($failure) {
            null => null,
            WriteUpdatePauseFailure::DirectoryNotCreated => PauseFailure::DirectoryNotCreated,
            WriteUpdatePauseFailure::RandomnessUnavailable => PauseFailure::RandomnessUnavailable,
            WriteUpdatePauseFailure::TemporaryFileNotWritten => PauseFailure::TemporaryFileNotWritten,
            WriteUpdatePauseFailure::FileNotReplaced => PauseFailure::FileNotReplaced,
        };
    }

    #[\NoDiscard]
    public function unpause(): ?UnpauseFailure
    {
        return null === $this->configuration->removeUpdatePause() ? null : UnpauseFailure::FileNotDeleted;
    }

    public function isDevelopmentRelease(): bool
    {
        return $this->configuration->paths->isDevelopmentRelease();
    }

    public function activeRelease(): array
    {
        return [$this->configuration->paths->codeDirectory, $this->configuration->paths->releaseId];
    }

    #[\NoDiscard]
    public function switchRelease(string $codeDirectory, string $releaseId): ?SwitchReleaseFailure
    {
        if ($this->isDevelopmentRelease()) {
            return SwitchReleaseError::DevelopmentRelease;
        }

        $dataDirectory = $this->configuration->paths->dataDirectory;
        $paths = InstallationPaths::parse($codeDirectory, $dataDirectory, $releaseId);
        if ($paths instanceof ParseInstallationPathsFailure) {
            return match ($paths) {
                ParseInstallationPathsFailure::InvalidCodeDirectory => new ReleaseFileFailed(ReleaseFileProblem::InvalidCodeDirectory, $codeDirectory),
                ParseInstallationPathsFailure::InvalidDataDirectory => new ReleaseFileFailed(ReleaseFileProblem::InvalidDataDirectory, $dataDirectory),
                ParseInstallationPathsFailure::InvalidReleaseId => new ReleaseFileFailed(ReleaseFileProblem::InvalidReleaseId, $releaseId),
            };
        }
        if (!is_dir($codeDirectory.'/backend') || !is_dir($codeDirectory.'/public')) {
            return new ReleaseFileFailed(ReleaseFileProblem::NotReleaseDirectory, $codeDirectory);
        }

        $files = self::files($codeDirectory.'/public', ['kcms-paths.php', 'kcms']);
        if (null === $files) {
            return new ReleaseFileFailed(ReleaseFileProblem::PublicFilesUnreadable, $codeDirectory.'/public');
        }
        usort($files, static fn (string $a, string $b): int => self::hasFixedName($a) <=> self::hasFixedName($b) ?: strcmp($a, $b));
        foreach ($files as $file) {
            $failure = self::copy($codeDirectory.'/public/'.$file, $this->documentRoot.'/'.$file);
            if (null !== $failure) {
                return $failure;
            }
        }

        $failure = new ConfigurationStore($this->documentRoot)->write(self::PATHS_FILE, [
            'code' => $paths->codeDirectory,
            'data' => $paths->dataDirectory,
            'release' => $paths->releaseId,
        ]);
        if (null !== $failure) {
            return match ($failure) {
                WriteConfigurationFailure::DirectoryNotCreated => SwitchReleaseError::PathsFileDirectoryNotCreated,
                WriteConfigurationFailure::RandomnessUnavailable => SwitchReleaseError::PathsFileRandomnessUnavailable,
                WriteConfigurationFailure::TemporaryFileNotWritten => SwitchReleaseError::PathsFileTemporaryFileNotWritten,
                WriteConfigurationFailure::FileNotReplaced => SwitchReleaseError::PathsFileNotReplaced,
            };
        }
        self::forgetCompiled($this->documentRoot.'/'.self::PATHS_FILE.'.php');

        return null;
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
     * @return null|list<string> null if the directory cannot be read
     */
    private static function files(string $directory, array $skip = []): ?array
    {
        $files = [];

        try {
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
        } catch (\UnexpectedValueException) {
            return null;
        }

        return $files;
    }

    /**
     * Copies a file under a temporary name and renames it over the target,
     * unless the target has the same content already.
     */
    #[\NoDiscard]
    private static function copy(string $source, string $target): ?SwitchReleaseFailure
    {
        if (is_file($target) && hash_file('sha256', $target) === hash_file('sha256', $source)) {
            return null;
        }
        $directory = dirname($target);
        if (!is_dir($directory) && !@mkdir($directory, 0o775, true) && !is_dir($directory)) {
            return new ReleaseFileFailed(ReleaseFileProblem::DirectoryNotCreated, $directory);
        }

        try {
            $suffix = bin2hex(random_bytes(6));
        } catch (RandomException) {
            return SwitchReleaseError::RandomnessUnavailable;
        }
        $temporary = sprintf('%s/.%s.%s.tmp', $directory, basename($target), $suffix);
        if (!@copy($source, $temporary) || !@rename($temporary, $target)) {
            @unlink($temporary);

            return new ReleaseFileFailed(ReleaseFileProblem::FileNotReplaced, $target);
        }
        if (str_ends_with($target, '.php')) {
            self::forgetCompiled($target);
        }

        return null;
    }

    private static function forgetCompiled(string $file): void
    {
        if (function_exists('opcache_invalidate')) {
            @opcache_invalidate($file, true);
        }
    }
}
