<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * The smoke test of the first request on new code after an update
 * (ADR 017). The composition in app implements it, in-process and without
 * HTTP requests to the instance (ADR 024).
 */
interface SmokeTest
{
    /**
     * Checks the new code. Null if it is healthy.
     */
    #[\NoDiscard]
    public function run(): ?RunSmokeTestFailure;
}
