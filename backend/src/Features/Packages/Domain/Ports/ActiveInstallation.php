<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\UpdateRejected;

/**
 * The parts of the installation an update switches (ADR 017, ADR 018):
 * the pause, the paths file with the active core release, the web root
 * files, and the static files of plugins.
 */
interface ActiveInstallation
{
    /**
     * Starts or changes the pause.
     *
     * @param null|string $verifying the update whose new code waits for its health check
     */
    public function pause(?string $verifying = null): void;

    public function unpause(): void;

    /**
     * Whether this is the development release, which no update replaces.
     */
    public function isDevelopmentRelease(): bool;

    /**
     * The code directory and release ID of the active core release.
     *
     * @return array{string, string}
     */
    public function activeRelease(): array;

    /**
     * Makes the release active: copies its web root files and switches
     * the paths file (ADR 017).
     *
     * @throws UpdateRejected
     */
    public function switchRelease(string $codeDirectory, string $releaseId): void;

    /**
     * Copies the plugin's frontend/ and assets/ to
     * app/plugins/<id>/<version>/ of the web root (ADR 012).
     *
     * @throws UpdateRejected
     */
    public function publishPluginFiles(string $pluginDirectory, string $pluginId, string $version): void;

    public function removePluginFiles(string $pluginId, string $version): void;
}
