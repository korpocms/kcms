<?php

declare(strict_types=1);

namespace Kcms\Features\Registration\Domain\Ports;

interface Transaction
{
    /**
     * Runs the work in one database transaction, which every feature's
     * writes of this request join. Any exception rolls all of it back and
     * is rethrown.
     *
     * @template T
     *
     * @param \Closure(): T $work
     *
     * @return T
     */
    public function run(\Closure $work): mixed;
}
