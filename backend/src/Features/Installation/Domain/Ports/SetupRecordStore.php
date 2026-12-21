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
    public function read(): SetupRecord;

    public function write(SetupRecord $record): void;

    /**
     * Runs the work while holding an exclusive lock, so that concurrent
     * requests cannot interleave their reads and writes of the record.
     *
     * @template T
     *
     * @param \Closure(): T $work
     *
     * @return T
     */
    public function exclusively(\Closure $work): mixed;
}
