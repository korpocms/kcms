<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Model\UpdateMode;
use Kcms\Features\Packages\Domain\Ports\ReadUpdateModeFailure;
use Kcms\Features\Packages\Domain\Ports\UpdateModeStore;

final class FakeUpdateMode implements UpdateModeStore
{
    public ReadUpdateModeFailure|UpdateMode $mode = UpdateMode::Automatic;

    #[\NoDiscard]
    public function read(): ReadUpdateModeFailure|UpdateMode
    {
        return $this->mode;
    }
}
