<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ConfigureDatabaseRefused|DatabaseConnectionFailed|DatabasePrivilegeMissing */
interface ConfigureDatabaseFailure extends Failure {}
