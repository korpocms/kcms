<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Ports\LockSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\ReadSetupRecordFailure;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;
use Kcms\Features\Installation\Domain\Ports\WriteSetupRecordFailure;

final class InMemorySetupRecords implements SetupRecordStore
{
    public SetupRecord $record;

    public ?ReadSetupRecordFailure $readFailure = null;

    public ?WriteSetupRecordFailure $writeFailure = null;

    public ?LockSetupRecordFailure $lockFailure = null;

    public function __construct()
    {
        $this->record = new SetupRecord();
    }

    public function read(): ReadSetupRecordFailure|SetupRecord
    {
        return $this->readFailure ?? $this->record;
    }

    public function write(SetupRecord $record): ?WriteSetupRecordFailure
    {
        if (null === $this->writeFailure) {
            $this->record = $record;
        }

        return $this->writeFailure;
    }

    public function exclusively(\Closure $work): mixed
    {
        return $this->lockFailure ?? $work();
    }
}
