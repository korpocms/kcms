<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Ports\CoreMigrations;
use Kcms\Features\Packages\Domain\Ports\PluginMigrations;

final class FakeMigrations implements CoreMigrations, PluginMigrations
{
    public ?\Throwable $failure = null;

    /** @var list<string> */
    public array $ran = [];

    public function migrate(string $codeDirectoryOrPluginId, string $namespace = '', string $directory = ''): array
    {
        if (null !== $this->failure) {
            throw $this->failure;
        }
        $this->ran[] = $codeDirectoryOrPluginId;

        return ['Version1'];
    }
}
