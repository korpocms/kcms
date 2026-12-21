<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\SetupRecord;
use Kcms\Features\Installation\Domain\Ports\SetupRecordStore;

final class InMemorySetupRecords implements SetupRecordStore
{
    public SetupRecord $record;

    public function __construct()
    {
        $this->record = new SetupRecord();
    }

    public function read(): SetupRecord
    {
        return $this->record;
    }

    public function write(SetupRecord $record): void
    {
        $this->record = $record;
    }

    public function exclusively(\Closure $work): mixed
    {
        return $work();
    }
}
