<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

// Forbidden: not final readonly, free text, and a nested failure.
class ImportFailed implements Failure
{
    public function __construct(
        public string $message,
        public Failure $cause,
    ) {}
}
