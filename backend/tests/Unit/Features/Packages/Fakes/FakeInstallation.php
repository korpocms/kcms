<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\UpdateRejected;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;

final class FakeInstallation implements ActiveInstallation
{
    /** @var null|false|string false without a pause, else the verifying update or null */
    public false|string|null $pause = false;

    public bool $failSwitch = false;

    /** @var list<string> */
    public array $events = [];

    public function __construct(
        public string $code = '/srv/kcms/releases/0.1.0',
        public string $release = '0.1.0',
        public bool $development = false,
    ) {}

    public function pause(?string $verifying = null): void
    {
        $this->pause = $verifying;
        $this->events[] = 'pause'.(null === $verifying ? '' : ':verifying');
    }

    public function unpause(): void
    {
        $this->pause = false;
        $this->events[] = 'unpause';
    }

    public function isDevelopmentRelease(): bool
    {
        return $this->development;
    }

    public function activeRelease(): array
    {
        return [$this->code, $this->release];
    }

    public function switchRelease(string $codeDirectory, string $releaseId): void
    {
        if ($this->failSwitch && $releaseId !== $this->release && '0.1.0' !== $releaseId) {
            throw new UpdateRejected('The disk is full.');
        }
        $this->code = $codeDirectory;
        $this->release = $releaseId;
        $this->events[] = 'switch:'.$releaseId;
    }

    public function publishPluginFiles(string $pluginDirectory, string $pluginId, string $version): void
    {
        $this->events[] = 'publish:'.$pluginId.'@'.$version;
    }

    public function removePluginFiles(string $pluginId, string $version): void
    {
        $this->events[] = 'unpublish:'.$pluginId.'@'.$version;
    }
}
