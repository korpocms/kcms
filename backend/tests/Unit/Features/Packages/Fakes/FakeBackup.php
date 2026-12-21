<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Ports\DatabaseBackup;

final class FakeBackup implements DatabaseBackup
{
    /** @var list<string> */
    public array $events = [];

    public function take(?string $pluginId, string $file): void
    {
        file_put_contents($file, 'snapshot');
        $this->events[] = 'take:'.($pluginId ?? 'all');
    }

    public function restore(?string $pluginId, string $file): void
    {
        $this->events[] = 'restore:'.($pluginId ?? 'all');
    }
}
