<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\SaveUpdateModeStoreFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateModeStore;

final class FakeUpdateMode implements UpdateModeStore
{
    public ReadUpdateModeFailure|UpdateMode $mode = UpdateMode::Automatic;

    public ?SaveUpdateModeStoreFailure $saveFailure = null;

    #[\NoDiscard]
    public function read(): ReadUpdateModeFailure|UpdateMode
    {
        return $this->mode;
    }

    #[\NoDiscard]
    public function save(UpdateMode $mode): ?SaveUpdateModeStoreFailure
    {
        if (null === $this->saveFailure) {
            $this->mode = $mode;
        }

        return $this->saveFailure;
    }
}
