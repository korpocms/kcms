<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Ports;

use Kcms\Features\System\Domain\Model\WorkerLimitLookup;

/**
 * Keeps the worker limit of ADR 045 in the installation's configuration.
 */
interface WorkerLimitStore
{
    /**
     * The stored worker limit, if one is set.
     */
    #[\NoDiscard]
    public function read(): ReadWorkerLimitFailure|WorkerLimitLookup;

    /**
     * Stores the worker limit, which the caller has checked; null removes it.
     */
    #[\NoDiscard]
    public function save(?int $workers): ?SaveWorkerLimitStoreFailure;
}
