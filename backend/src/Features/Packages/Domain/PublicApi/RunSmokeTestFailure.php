<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * The first problem the smoke test found in the new code.
 *
 * @phpstan-sealed SmokeTestError|SmokeTestMigrationsPending|SmokeTestOperationFailed|SmokeTestPageFailed
 */
interface RunSmokeTestFailure extends Failure {}
