<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Features\Installation\Domain\Model\SetupRecord;

/**
 * The stored setup state. It lives in a file, because the setup runs
 * before there is a database.
 */
interface SetupRecordStore
{
    /**
     * The stored record, or a new one while nothing is stored.
     */
    #[\NoDiscard]
    public function read(): ReadSetupRecordFailure|SetupRecord;

    /**
     * Null on success.
     */
    #[\NoDiscard]
    public function write(SetupRecord $record): ?WriteSetupRecordFailure;

    /**
     * Runs the work while holding an exclusive lock, so that concurrent
     * requests cannot interleave their reads and writes of the record.
     * The work does not run if the lock cannot be taken.
     *
     * @template T
     *
     * @param \Closure(): T $work
     *
     * @return LockSetupRecordFailure|T
     */
    #[\NoDiscard]
    public function exclusively(\Closure $work): mixed;
}
