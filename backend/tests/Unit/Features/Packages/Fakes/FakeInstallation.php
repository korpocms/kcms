<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Packages\Domain\Ports\ActiveInstallation;
use Kcms\Features\Packages\Domain\Ports\PauseFailure;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileFailed;
use Kcms\Features\Packages\Domain\Ports\ReleaseFileProblem;
use Kcms\Features\Packages\Domain\Ports\SwitchReleaseFailure;
use Kcms\Features\Packages\Domain\Ports\UnpauseFailure;

final class FakeInstallation implements ActiveInstallation
{
    /** @var null|false|string false without a pause, else the verifying update or null */
    public false|string|null $pause = false;

    public bool $failSwitch = false;

    /** Whether switching to a new release breaks off with a bug. */
    public bool $bugInSwitch = false;

    public ?UnpauseFailure $unpauseFailure = null;

    /** @var list<string> */
    public array $events = [];

    public function __construct(
        public string $code = '/srv/kcms/releases/0.1.0',
        public string $release = '0.1.0',
        public bool $development = false,
    ) {}

    #[\NoDiscard]
    public function pause(?string $verifying = null): ?PauseFailure
    {
        $this->pause = $verifying;
        $this->events[] = 'pause'.(null === $verifying ? '' : ':verifying');

        return null;
    }

    #[\NoDiscard]
    public function unpause(): ?UnpauseFailure
    {
        if (null !== $this->unpauseFailure) {
            return $this->unpauseFailure;
        }
        $this->pause = false;
        $this->events[] = 'unpause';

        return null;
    }

    public function isDevelopmentRelease(): bool
    {
        return $this->development;
    }

    public function activeRelease(): array
    {
        return [$this->code, $this->release];
    }

    #[\NoDiscard]
    public function switchRelease(string $codeDirectory, string $releaseId): ?SwitchReleaseFailure
    {
        $isNew = $releaseId !== $this->release && '0.1.0' !== $releaseId;
        if ($this->bugInSwitch && $isNew) {
            // Half switched: the code directory changed, the release did not.
            $this->code = $codeDirectory;

            throw new Unrecoverable('the web root files of a release are listed once');
        }
        if ($this->failSwitch && $isNew) {
            return new ReleaseFileFailed(ReleaseFileProblem::FileNotReplaced, '/srv/www/index.php');
        }
        $this->code = $codeDirectory;
        $this->release = $releaseId;
        $this->events[] = 'switch:'.$releaseId;

        return null;
    }
}
