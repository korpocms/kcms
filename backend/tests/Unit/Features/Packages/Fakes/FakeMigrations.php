<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Packages\Fakes;

use Kcms\Features\Packages\Domain\Ports\CoreMigrations;
use Kcms\Features\Packages\Domain\Ports\MigrateCoreFailure;

final class FakeMigrations implements CoreMigrations
{
    public ?MigrateCoreFailure $failure = null;

    /** @var list<string> */
    public array $ran = [];

    #[\NoDiscard]
    public function migrate(string $codeDirectory): array|MigrateCoreFailure
    {
        if (null !== $this->failure) {
            return $this->failure;
        }
        $this->ran[] = $codeDirectory;

        return ['Version1'];
    }
}
