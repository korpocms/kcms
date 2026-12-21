<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;
use Kcms\Features\Packages\Domain\Ports\RestoreBackupFailure;
use Kcms\Features\Packages\Domain\Ports\TakeBackupFailure;

final class FakeBackup implements DatabaseBackup
{
    /** @var list<string> */
    public array $events = [];

    #[\NoDiscard]
    public function take(string $file): ?TakeBackupFailure
    {
        file_put_contents($file, 'snapshot');
        $this->events[] = 'take';

        return null;
    }

    #[\NoDiscard]
    public function restore(string $file): ?RestoreBackupFailure
    {
        $this->events[] = 'restore';

        return null;
    }
}
