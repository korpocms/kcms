<?php

declare(strict_types=1);

namespace Kcms\Features\Installation\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the installation cannot use a database.
 *
 * @phpstan-sealed TestConnectionFailed|TestDatabaseError|TestPrivilegeMissing
 */
interface TestDatabaseFailure extends Failure {}
