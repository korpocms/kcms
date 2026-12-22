<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The API operation of the smoke test did not answer 200.
 */
final readonly class SmokeTestOperationFailed implements RunSmokeTestFailure
{
    public function __construct(
        public string $operation,
        public int $status,
    ) {}
}
