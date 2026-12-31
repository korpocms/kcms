<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Features\Packages\Domain\Model\UpdateMode;

/**
 * The update mode the administrators chose (PRD 003).
 */
interface UpdateModeStore
{
    /**
     * The stored mode, or automatic while none is stored.
     */
    #[\NoDiscard]
    public function read(): ReadUpdateModeFailure|UpdateMode;

    /**
     * Stores the mode, also in place of one that cannot be read.
     */
    #[\NoDiscard]
    public function save(UpdateMode $mode): ?SaveUpdateModeStoreFailure;
}
