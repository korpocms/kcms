<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Ports\CoreMigrations;

final class FakeMigrations implements CoreMigrations
{
    public ?\Throwable $failure = null;

    /** @var list<string> */
    public array $ran = [];

    public function migrate(string $codeDirectory): array
    {
        if (null !== $this->failure) {
            throw $this->failure;
        }
        $this->ran[] = $codeDirectory;

        return ['Version1'];
    }
}
