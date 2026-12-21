<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The parts of the installation an update switches (ADR 017, ADR 018):
 * the pause, the paths file with the active core release, and the web
 * root files.
 */
interface ActiveInstallation
{
    /**
     * Starts or changes the pause. Null on success.
     *
     * @param null|string $verifying the update whose new code waits for its health check
     */
    #[\NoDiscard]
    public function pause(?string $verifying = null): ?PauseFailure;

    /**
     * Ends the pause. Null on success.
     */
    #[\NoDiscard]
    public function unpause(): ?UnpauseFailure;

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
     * the paths file (ADR 017). Null on success.
     */
    #[\NoDiscard]
    public function switchRelease(string $codeDirectory, string $releaseId): ?SwitchReleaseFailure;
}
