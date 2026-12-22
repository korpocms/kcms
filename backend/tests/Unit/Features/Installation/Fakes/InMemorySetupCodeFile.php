<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Installation\Fakes;

use Kcms\Features\Installation\Domain\Model\SetupCode;
use Kcms\Features\Installation\Domain\Ports\DeleteSetupCodeFailure;
use Kcms\Features\Installation\Domain\Ports\SetupCodeFile;
use Kcms\Features\Installation\Domain\Ports\WriteSetupCodeFailure;

final class InMemorySetupCodeFile implements SetupCodeFile
{
    public ?SetupCode $code = null;

    public ?WriteSetupCodeFailure $writeFailure = null;

    public ?DeleteSetupCodeFailure $deleteFailure = null;

    public function read(): ?SetupCode
    {
        return $this->code;
    }

    public function write(SetupCode $code): ?WriteSetupCodeFailure
    {
        if (null === $this->writeFailure) {
            $this->code = $code;
        }

        return $this->writeFailure;
    }

    public function delete(): ?DeleteSetupCodeFailure
    {
        if (null === $this->deleteFailure) {
            $this->code = null;
        }

        return $this->deleteFailure;
    }
}
