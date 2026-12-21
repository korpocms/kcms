<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Ports\SetupCodeFile;

final class InMemorySetupCodeFile implements SetupCodeFile
{
    public ?SetupCode $code = null;

    public function read(): ?SetupCode
    {
        return $this->code;
    }

    public function write(SetupCode $code): void
    {
        $this->code = $code;
    }

    public function delete(): void
    {
        $this->code = null;
    }
}
