<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

/**
 * Core migrations of the new code have not run.
 */
final readonly class SmokeTestMigrationsPending implements RunSmokeTestFailure
{
    /**
     * @param list<string> $versions
     */
    public function __construct(public array $versions) {}
}
