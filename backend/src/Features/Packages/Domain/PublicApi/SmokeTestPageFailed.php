<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The public page did not answer 200.
 */
final readonly class SmokeTestPageFailed implements RunSmokeTestFailure
{
    public function __construct(public int $status) {}
}
